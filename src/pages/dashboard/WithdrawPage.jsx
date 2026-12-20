import { useEffect, useState, useMemo } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';

const FALLBACK_PAYOUT_METHODS = [
  { assetId: 'usdt_trc20', symbol: 'USDT', network: 'TRON (TRC20)' },
  { assetId: 'btc_mainnet', symbol: 'BTC', network: 'BTC (Bitcoin Mainnet)' },
];

export default function WithdrawPage() {
  const [configuredAssets, setConfiguredAssets] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [profile, setProfile] = useState({});
  const [assetId, setAssetId] = useState('usdt_trc20');
  const [amount, setAmount] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  useEffect(() => {
    const unsubAssets = platformService.subscribeCryptoAssets((assetList) => {
      const supported = (assetList || []).filter(
        (a) => String(a.symbol || '').toUpperCase() !== 'ETH'
      );
      setConfiguredAssets(supported);
    });
    const unsubDash = platformService.subscribeUserDashboard((dash) => {
      setWithdrawals(dash.withdrawals || []);
      setProfile(dash.profile || {});
    });
    return () => {
      unsubAssets();
      unsubDash();
    };
  }, []);

  const methods = useMemo(() => {
    return configuredAssets.length > 0 ? configuredAssets : FALLBACK_PAYOUT_METHODS;
  }, [configuredAssets]);

  useEffect(() => {
    if (methods.length > 0 && !methods.some((m) => m.assetId === assetId)) {
      setAssetId(methods[0].assetId);
    }
  }, [methods, assetId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    setSubmitting(true);
    try {
      const idempotencyKey = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await platformService.submitWithdrawalRequest({
        assetId,
        amount: Number(amount),
        destinationAddress,
        idempotencyKey,
      });
      setStatus({
        type: 'success',
        text: `Withdrawal request ${res.withdrawalId} submitted. Funds have been reserved pending administrator approval and external payout.`,
      });
      setAmount('');
      setDestinationAddress('');
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Withdrawal submission failed.' });
    } finally {
      setSubmitting(false);
    }
  }

  const selectedAsset = methods.find((a) => a.assetId === assetId);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Withdrawal Request</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Place a withdrawal request. Once approved, the administrator pays you externally and
            records your settlement reference.
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          <div className="px-4 py-2.5 rounded-xl bg-white border border-neutral-200">
            Available:{' '}
            <span className="font-bold text-[#111111] tabular-nums">
              {formatCurrency(profile.availableBalance || 0)}
            </span>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-white border border-neutral-200">
            Reserved:{' '}
            <span className="font-bold text-amber-700 tabular-nums">
              {formatCurrency(profile.reservedBalance || 0)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-6 space-y-5"
        >
          <h2 className="text-lg font-bold text-[#111111]">Request Payout</h2>

          {status.text && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                status.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Payout Method
              </label>
              <select
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white"
              >
                {methods.map((a) => (
                  <option key={a.assetId} value={a.assetId}>
                    {a.symbol} ({a.network})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Withdrawal Amount (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="20"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Min $20.00"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Destination Wallet Address ({selectedAsset?.symbol || 'Crypto'})
            </label>
            <input
              type="text"
              required
              value={destinationAddress}
              onChange={(e) => setDestinationAddress(e.target.value)}
              placeholder={
                selectedAsset?.symbol === 'BTC'
                  ? 'bc1q... or 1.../3...'
                  : 'T... (TRON TRC20 wallet address)'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 font-mono text-xs"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-[#E82127] shrink-0 mt-0.5" />
            <span>
              Requested funds are reserved immediately to prevent double spending. Once reviewed,
              payouts are sent externally by the administrator.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-5 py-3 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Reserving & Submitting...' : 'Submit Withdrawal Request'}
          </button>
        </form>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-6 space-y-3 text-xs text-neutral-600">
          <h2 className="text-lg font-bold text-[#111111]">Withdrawal Process</h2>
          <p>• Minimum withdrawal: $20.00 USD equivalent.</p>
          <p>• Available balance is verified and locked into Reserved Balance upon submission.</p>
          <p>• Once approved, the administrator pays your destination wallet externally and marks the request Completed.</p>
          <p>• Any rejected request automatically refunds reserved funds back to Available Balance.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-[#111111]">Withdrawal History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Method</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Destination</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Reference / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {withdrawals.map((w) => (
                <tr key={w.withdrawalId}>
                  <td className="px-6 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                    {formatDateTime(w.createdAt)}
                  </td>
                  <td className="px-6 py-3.5 font-medium text-[#111111]">{w.asset}</td>
                  <td className="px-6 py-3.5 font-semibold tabular-nums">{formatCurrency(w.amount)}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-neutral-500 max-w-[180px] truncate">
                    {w.destinationAddress}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={w.status} />
                  </td>
                  <td className="px-6 py-3.5 text-xs text-neutral-600">
                    {w.rejectionReason || w.processingReference || '—'}
                  </td>
                </tr>
              ))}
              {withdrawals.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-xs text-neutral-500">
                    No withdrawals requested yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
