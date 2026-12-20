import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { STARTER_INVESTMENT_PRODUCTS } from '../../config/catalogDefaults';
import { getPlanParticipationRate } from '../../services/investmentValuation';
import { formatCurrency } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';

export default function PlansPage() {
  const [products, setProducts] = useState(STARTER_INVESTMENT_PRODUCTS);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const unsub = platformService.subscribeInvestmentProducts((list) => {
      if (Array.isArray(list) && list.length > 0) {
        const existingIds = new Set(list.map((p) => p.productId));
        const unseededExtras = STARTER_INVESTMENT_PRODUCTS.filter(
          (p) => !existingIds.has(p.productId)
        );
        setProducts([...list, ...unseededExtras]);
      } else {
        setProducts(STARTER_INVESTMENT_PRODUCTS);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">
          Investment Catalog
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#111111]">
          Available Investment Products
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
          All investment products, limits, and return methodologies are configured by platform
          administrators. No returns are automatically guaranteed from Tesla market movements.
        </p>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-neutral-500">Loading investment products...</div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center text-sm text-neutral-600">
          No active investment products are currently published.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p) => {
            const rate = getPlanParticipationRate(p);
            return (
              <div
                key={p.productId}
                className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between shadow-xs"
              >
                <div className="space-y-4">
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
                  <div>
                    <h2 className="text-lg font-bold text-[#111111]">{p.name}</h2>
                    <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">{p.description}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-100 text-xs">
                    <div>
                      <span className="text-neutral-500 block">Min Allocation</span>
                      <span className="font-bold text-[#111111] tabular-nums">
                        {formatCurrency(p.minimumAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Max Allocation</span>
                      <span className="font-bold text-[#111111] tabular-nums">
                        {formatCurrency(p.maximumAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs space-y-1.5">
                    <p className="font-semibold text-[#111111]">Return Methodology</p>
                    <p className="text-neutral-600 leading-relaxed">{p.returnMethodology}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{p.riskDisclosure}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="mt-6 w-full px-4 py-2.5 rounded-xl bg-[#111111] text-white text-sm font-medium hover:bg-[#E82127] transition-colors cursor-pointer"
                >
                  View Details
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name || ''}>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-neutral-500">Product ID: {selected.productId}</span>
              <StatusBadge status={selected.status} />
            </div>
            <p className="text-neutral-700 leading-relaxed">{selected.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
              <div>
                <span className="text-neutral-500 block">Minimum</span>
                <span className="font-bold text-[#111111]">{formatCurrency(selected.minimumAmount)}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">Maximum</span>
                <span className="font-bold text-[#111111]">{formatCurrency(selected.maximumAmount)}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">Duration</span>
                <span className="font-bold text-[#111111]">{selected.duration}</span>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-[#111111]">Exposure Structure</h4>
              <p className="text-neutral-600 mt-1">{selected.exposureType}</p>
            </div>
            <div>
              <h4 className="font-semibold text-[#111111]">Return Methodology</h4>
              <p className="text-neutral-600 mt-1">{selected.returnMethodology}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Associated Investment Risks:</strong> {selected.riskDisclosure}
            </div>
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-neutral-700 font-medium cursor-pointer"
              >
                Close
              </button>
              <Link
                to={isAuthenticated ? '/dashboard/plans' : '/register'}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#E82127] text-white font-semibold hover:bg-[#c81b20]"
              >
                <ShieldCheck className="w-4 h-4" />
                {isAuthenticated ? 'Allocate in Dashboard' : 'Register to Allocate'}
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
