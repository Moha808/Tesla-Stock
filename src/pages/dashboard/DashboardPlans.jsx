import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, AlertTriangle, TrendingUp } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { fetchTeslaMarketData } from '../../services/marketService';
import { getPlanParticipationRate } from '../../services/investmentValuation';
import { formatCurrency } from '../../services/validation';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function DashboardPlans() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [availableBalance, setAvailableBalance] = useState(0);
  const [liveTslaPrice, setLiveTslaPrice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubProducts = platformService.subscribeInvestmentProducts((prods) => {
      setProducts(prods);
      setLoading(false);
    });
    const unsubDash = platformService.subscribeUserDashboard((dash) => {
      setAvailableBalance(dash.profile?.availableBalance ?? user?.availableBalance ?? 0);
    });
    fetchTeslaMarketData({ range: '1d' })
      .then((res) => {
        if (res.status === 'available' && res.data?.price) {
          setLiveTslaPrice(res.data.price);
        }
      })
      .catch(() => {});

    return () => {
      unsubProducts();
      unsubDash();
    };
  }, [user?.availableBalance]);

  async function handleInvest(e) {
    e.preventDefault();
    if (!selected) return;
    if (selected.isCatalogPreview) {
      setFeedback({
        type: 'error',
        text: 'This starter plan is awaiting administrator activation in Firestore. Sign in at /admin to publish the catalog.',
      });
      return;
    }
    setFeedback({ type: '', text: '' });
    setSubmitting(true);
    try {
      let entryPrice = liveTslaPrice;
      if (!entryPrice) {
        const mkt = await fetchTeslaMarketData({ range: '1d' });
        if (mkt.status === 'available' && mkt.data?.price) {
          entryPrice = mkt.data.price;
        }
      }

      const inv = await platformService.submitInvestmentRequest({
        productId: selected.productId,
        amount: Number(amount),
        acceptedTerms,
        entryBenchmarkPrice: entryPrice,
      });
      setFeedback({
        type: 'success',
        text: `Investment allocation ${inv.investmentId} recorded successfully.`,
      });
      setAmount('');
      setAcceptedTerms(false);
      setTimeout(() => {
        setSelected(null);
        navigate('/dashboard/investments');
      }, 900);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to submit investment request.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Investment Plans</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Each plan responds dynamically to live NASDAQ:TSLA market performance according to its
            sensitivity factor.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {liveTslaPrice && (
            <div className="px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#E82127]" />
              <span>TSLA Live:</span>
              <span className="font-bold text-[#111111] tabular-nums">
                {formatCurrency(liveTslaPrice)}
              </span>
            </div>
          )}
          <div className="px-4 py-2.5 rounded-xl bg-white border border-neutral-200">
            Available Balance:{' '}
            <span className="font-bold text-[#111111] tabular-nums">
              {formatCurrency(availableBalance)}
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-neutral-500">Loading products...</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p) => {
            const rate = getPlanParticipationRate(p);
            return (
              <div
                key={p.productId}
                className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-neutral-500">
                      <Clock className="w-3.5 h-3.5" /> {p.duration}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[11px] font-mono font-semibold text-[#111111]">
                        {rate.toFixed(2)}x TSLA
                      </span>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                  <h2 className="text-lg font-bold text-[#111111]">{p.name}</h2>
                  <p className="text-sm text-neutral-600 leading-relaxed">{p.description}</p>
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-100 text-xs">
                    <div>
                      <span className="text-neutral-500 block">Minimum</span>
                      <span className="font-bold text-[#111111]">{formatCurrency(p.minimumAmount)}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Maximum</span>
                      <span className="font-bold text-[#111111]">{formatCurrency(p.maximumAmount)}</span>
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    <strong className="text-[#111111]">Methodology:</strong> {p.returnMethodology}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(p);
                    setAmount(String(p.minimumAmount));
                    setAcceptedTerms(false);
                    setFeedback({ type: '', text: '' });
                  }}
                  className="mt-6 w-full px-4 py-2.5 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors cursor-pointer"
                >
                  {p.isCatalogPreview ? 'Preview Terms & Details' : 'Review & Allocate'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name || ''}>
        {selected && (
          <form onSubmit={handleInvest} className="space-y-4 text-sm text-[#111111]">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Exposure Disclosure:</strong> {selected.exposureType}. {selected.riskDisclosure}
              </span>
            </div>

            <div className="text-xs space-y-1.5 bg-neutral-50 p-4 rounded-xl border border-neutral-200 text-neutral-700">
              <p>
                <strong className="text-[#111111]">Duration:</strong> {selected.duration}
              </p>
              <p>
                <strong className="text-[#111111]">TSLA Sensitivity:</strong>{' '}
                {getPlanParticipationRate(selected).toFixed(2)}x benchmark tracking
                {liveTslaPrice ? ` (Entry benchmark: ${formatCurrency(liveTslaPrice)})` : ''}
              </p>
              <p>
                <strong className="text-[#111111]">Allocation Bounds:</strong>{' '}
                {formatCurrency(selected.minimumAmount)} – {formatCurrency(selected.maximumAmount)}
              </p>
              <p>
                <strong className="text-[#111111]">Your Available Balance:</strong>{' '}
                <span className="font-semibold text-[#111111]">{formatCurrency(availableBalance)}</span>
              </p>
              <p>
                <strong className="text-[#111111]">Return Methodology:</strong>{' '}
                {selected.returnMethodology}
              </p>
            </div>

            {feedback.text && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Investment Amount (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min={selected.minimumAmount}
                max={selected.maximumAmount}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 accent-[#E82127]"
              />
              <span>
                I understand this allocation does not represent direct Tesla, Inc. share ownership,
                carries risk of capital loss, and has no guaranteed profit.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-neutral-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-[#E82127] text-white text-xs font-semibold hover:bg-[#c81b20] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Investment Request'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
