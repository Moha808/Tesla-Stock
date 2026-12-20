import { useEffect, useState } from 'react';
import { Plus, AlertCircle } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { STARTER_INVESTMENT_PRODUCTS } from '../../config/catalogDefaults';
import { fetchTeslaMarketData } from '../../services/marketService';
import { computeLiveInvestmentValuation } from '../../services/investmentValuation';
import { formatCurrency, formatShortDate } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

const EMPTY_PRODUCT = {
  name: '',
  description: '',
  minimumAmount: 500,
  maximumAmount: 100000,
  duration: '90 Days',
  durationDays: 90,
  participationRate: 1.0,
  returnMethodology: '',
  exposureType: 'Indirect / Synthetic Benchmark Tracking (Non-Equity)',
  riskDisclosure: '',
  status: 'active',
};

export default function AdminInvestments() {
  const [data, setData] = useState({ investmentProducts: [], investments: [] });
  const [productModal, setProductModal] = useState({ open: false, productId: null, form: EMPTY_PRODUCT });
  const [invModal, setInvModal] = useState(null);
  const [marketData, setMarketData] = useState(null);
  const [perfDelta, setPerfDelta] = useState('0');
  const [perfNote, setPerfNote] = useState('');
  const [invStatus, setInvStatus] = useState('active');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard(setData);
    fetchTeslaMarketData({ range: '1mo' })
      .then((res) => {
        if (res.status === 'available' && res.data) setMarketData(res.data);
      })
      .catch(() => {});
    return () => unsub();
  }, []);

  async function saveProduct(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await platformService.adminSaveProduct({
        productId: productModal.productId,
        payload: productModal.form,
      });
      setProductModal({ open: false, productId: null, form: EMPTY_PRODUCT });
    } catch (err) {
      setError(err.message || 'Failed to save investment product.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleProductStatus(p) {
    setError('');
    try {
      await platformService.adminSaveProduct({
        productId: p.productId,
        payload: { ...p, status: p.status === 'active' ? 'inactive' : 'active' },
      });
    } catch (err) {
      setError(err.message || 'Failed to update product status.');
    }
  }

  async function updateUserInvestment(e) {
    e.preventDefault();
    if (!invModal) return;
    setBusy(true);
    setError('');
    try {
      const liveVal = computeLiveInvestmentValuation(invModal, marketData);
      const isSettling =
        invModal.status === 'active' && (invStatus === 'matured' || invStatus === 'closed');
      await platformService.adminUpdateInvestment({
        investmentId: invModal.investmentId,
        status: invStatus,
        performanceDelta: Number(perfDelta) || 0,
        note: perfNote,
        settlePnl: isSettling ? Number((liveVal.totalPnl + (Number(perfDelta) || 0)).toFixed(2)) : null,
      });
      setInvModal(null);
    } catch (err) {
      setError(err.message || 'Failed to update investment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Investment Product &amp; Allocation Management</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Configure investment products, methodologies, verified performance marks, and maturities.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {STARTER_INVESTMENT_PRODUCTS.some(
            (starter) => !(data.investmentProducts || []).some((p) => p.productId === starter.productId)
          ) && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await platformService.adminPublishStarterCatalog({ products: true, crypto: false });
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-[#E82127] text-white text-xs font-semibold hover:bg-[#c81b20] cursor-pointer"
            >
              {(data.investmentProducts || []).length === 0
                ? 'Publish Starter Products'
                : 'Sync New Starter Plans'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setProductModal({ open: true, productId: null, form: EMPTY_PRODUCT })}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Product
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Products */}
      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-[#111111]">Investment Products</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Bounds</th>
                <th className="px-6 py-3">Duration</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(data.investmentProducts || []).map((p) => (
                <tr key={p.productId}>
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-[#111111]">{p.name}</p>
                    <p className="text-xs text-neutral-500 max-w-md truncate">{p.returnMethodology}</p>
                  </td>
                  <td className="px-6 py-3.5 text-xs tabular-nums">
                    {formatCurrency(p.minimumAmount)} – {formatCurrency(p.maximumAmount)}
                  </td>
                  <td className="px-6 py-3.5 text-xs">{p.duration}</td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-6 py-3.5 flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setProductModal({ open: true, productId: p.productId, form: p })}
                      className="font-semibold text-[#111111] hover:text-[#E82127] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleProductStatus(p)}
                      className="font-semibold text-neutral-600 hover:underline cursor-pointer"
                    >
                      {p.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
              {(data.investmentProducts || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-xs text-neutral-500">
                    No products published yet. Click Publish Starter Products or Create Product above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Investments */}
      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-[#111111]">User Investment Allocations</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">ID</th>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Product</th>
                <th className="px-6 py-3">Principal</th>
                <th className="px-6 py-3">Maturity</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(data.investments || []).map((inv) => (
                <tr key={inv.investmentId}>
                  <td className="px-6 py-3.5 font-mono text-xs text-neutral-500">{inv.investmentId}</td>
                  <td className="px-6 py-3.5 font-mono text-xs">{inv.userId}</td>
                  <td className="px-6 py-3.5 font-medium text-[#111111]">{inv.productName}</td>
                  <td className="px-6 py-3.5 font-bold tabular-nums">{formatCurrency(inv.principalAmount)}</td>
                  <td className="px-6 py-3.5 text-xs">{formatShortDate(inv.maturityDate)}</td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        setInvModal(inv);
                        setInvStatus(inv.status);
                        setPerfDelta('0');
                        setPerfNote('');
                      }}
                      className="text-xs font-semibold text-[#E82127] hover:underline cursor-pointer"
                    >
                      Record Performance / Maturity
                    </button>
                  </td>
                </tr>
              ))}
              {(data.investments || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-xs text-neutral-500">
                    No investor allocations recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={productModal.open}
        onClose={() => setProductModal({ open: false, productId: null, form: EMPTY_PRODUCT })}
        title={productModal.productId ? 'Edit Investment Product' : 'Create Investment Product'}
      >
        <form onSubmit={saveProduct} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Product Name</label>
            <input
              type="text"
              required
              value={productModal.form.name}
              onChange={(e) =>
                setProductModal((s) => ({ ...s, form: { ...s.form, name: e.target.value } }))
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Description</label>
            <textarea
              rows={2}
              required
              value={productModal.form.description}
              onChange={(e) =>
                setProductModal((s) => ({ ...s, form: { ...s.form, description: e.target.value } }))
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold mb-1">Min ($)</label>
              <input
                type="number"
                required
                value={productModal.form.minimumAmount}
                onChange={(e) =>
                  setProductModal((s) => ({
                    ...s,
                    form: { ...s.form, minimumAmount: Number(e.target.value) },
                  }))
                }
                className="w-full p-2 rounded-xl border border-neutral-300"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Max ($)</label>
              <input
                type="number"
                required
                value={productModal.form.maximumAmount}
                onChange={(e) =>
                  setProductModal((s) => ({
                    ...s,
                    form: { ...s.form, maximumAmount: Number(e.target.value) },
                  }))
                }
                className="w-full p-2 rounded-xl border border-neutral-300"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Days</label>
              <input
                type="number"
                required
                value={productModal.form.durationDays}
                onChange={(e) =>
                  setProductModal((s) => ({
                    ...s,
                    form: {
                      ...s.form,
                      durationDays: Number(e.target.value),
                      duration: `${e.target.value} Days`,
                    },
                  }))
                }
                className="w-full p-2 rounded-xl border border-neutral-300"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">
              TSLA Market Sensitivity (e.g. 1.0 = 100%, 0.75 = 75%, 0.25 = 25%)
            </label>
            <input
              type="number"
              step="0.05"
              min="0.05"
              max="3"
              required
              value={productModal.form.participationRate ?? 1.0}
              onChange={(e) =>
                setProductModal((s) => ({
                  ...s,
                  form: { ...s.form, participationRate: Number(e.target.value) },
                }))
              }
              className="w-full p-2 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Return Methodology</label>
            <textarea
              rows={2}
              required
              value={productModal.form.returnMethodology}
              onChange={(e) =>
                setProductModal((s) => ({
                  ...s,
                  form: { ...s.form, returnMethodology: e.target.value },
                }))
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Risk Disclosure</label>
            <textarea
              rows={2}
              required
              value={productModal.form.riskDisclosure}
              onChange={(e) =>
                setProductModal((s) => ({ ...s, form: { ...s.form, riskDisclosure: e.target.value } }))
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-[#111111] text-white font-semibold hover:bg-[#E82127] cursor-pointer"
            >
              Save Product
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(invModal)} onClose={() => setInvModal(null)} title={`Manage ${invModal?.investmentId || ''}`}>
        {invModal && (
          <form onSubmit={updateUserInvestment} className="space-y-4 text-xs text-[#111111]">
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p>
                <strong>Product:</strong> {invModal.productName} ({formatCurrency(invModal.principalAmount)})
              </p>
              <p>
                <strong>Live Plan Valuation:</strong>{' '}
                {formatCurrency(computeLiveInvestmentValuation(invModal, marketData).currentValue)}{' '}
                (Plan P&amp;L:{' '}
                {formatCurrency(computeLiveInvestmentValuation(invModal, marketData).totalPnl)})
              </p>
            </div>
            <div>
              <label className="block font-semibold mb-1">Verified Performance Delta (USD, +/-)</label>
              <input
                type="number"
                step="0.01"
                value={perfDelta}
                onChange={(e) => setPerfDelta(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Methodology Reference Note</label>
              <input
                type="text"
                value={perfNote}
                onChange={(e) => setPerfNote(e.target.value)}
                placeholder="e.g., TSLA benchmark close mark-to-market"
                className="w-full p-2.5 rounded-xl border border-neutral-300"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Investment Status</label>
              <select
                value={invStatus}
                onChange={(e) => setInvStatus(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
              >
                <option value="active">Active</option>
                <option value="matured">Matured (Settle Principal + Return to Available)</option>
                <option value="closed">Closed (Settle)</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#111111] text-white font-semibold hover:bg-[#E82127] cursor-pointer"
            >
              Apply Verified Update
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
