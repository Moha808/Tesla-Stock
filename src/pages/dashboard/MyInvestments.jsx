import { useEffect, useState } from 'react';
import { RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { fetchTeslaMarketData, subscribeTeslaLiveTrades } from '../../services/marketService';
import { computeLiveInvestmentValuation } from '../../services/investmentValuation';
import { formatCurrency, formatShortDate } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function MyInvestments() {
  const [investments, setInvestments] = useState([]);
  const [marketData, setMarketData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const unsub = platformService.subscribeUserDashboard((d) => {
      setInvestments(d.investments || []);
      setLoading(false);
    });

    const loadMarket = () => {
      fetchTeslaMarketData({ range: '1mo' })
        .then((res) => {
          if (res.status === 'available' && res.data) {
            setMarketData(res.data);
          }
        })
        .catch(() => {});
    };

    loadMarket();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadMarket();
    }, 10000);
    const unsubTrades = subscribeTeslaLiveTrades(({ price, timestamp }) => {
      setMarketData((prev) => (prev ? { ...prev, price, timestamp } : prev));
    });

    return () => {
      unsub();
      unsubTrades();
      clearInterval(timer);
    };
  }, []);

  const selectedValuation = selected ? computeLiveInvestmentValuation(selected, marketData) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">My Investments</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Live valuations respond in real time to NASDAQ:TSLA performance and each plan&apos;s
            sensitivity factor.
          </p>
        </div>
        {marketData?.price && (
          <div className="px-4 py-2 rounded-xl bg-white border border-neutral-200 text-xs flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-neutral-600">TSLA Benchmark:</span>
            <span className="font-bold text-[#111111] tabular-nums">
              {formatCurrency(marketData.price)}
            </span>
            {marketData.marketStatus && (
              <span className="text-neutral-500">({marketData.marketStatus})</span>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-neutral-500">Loading investments...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-6 py-3">Sensitivity</th>
                  <th className="px-6 py-3">Principal</th>
                  <th className="px-6 py-3">Current Value</th>
                  <th className="px-6 py-3">Plan P&amp;L</th>
                  <th className="px-6 py-3">Maturity</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {investments.map((inv) => {
                  const val = computeLiveInvestmentValuation(inv, marketData);
                  const isPos = val.totalPnl >= 0;
                  return (
                    <tr key={inv.investmentId} className="hover:bg-neutral-50/70">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-[#111111]">{inv.productName}</p>
                        <p className="font-mono text-[11px] text-neutral-500">{inv.investmentId}</p>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-neutral-600">
                        {val.participationRate.toFixed(2)}x TSLA
                      </td>
                      <td className="px-6 py-4 tabular-nums font-medium text-[#111111]">
                        {formatCurrency(inv.principalAmount)}
                      </td>
                      <td className="px-6 py-4 tabular-nums font-bold text-[#111111]">
                        {formatCurrency(val.currentValue)}
                      </td>
                      <td
                        className={`px-6 py-4 tabular-nums font-semibold ${
                          isPos ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {isPos ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          {isPos ? '+' : ''}
                          {formatCurrency(val.totalPnl)} ({isPos ? '+' : ''}
                          {val.planReturnPct.toFixed(2)}%)
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-neutral-600">
                        {formatShortDate(inv.maturityDate)}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => setSelected(inv)}
                          className="text-xs font-semibold text-[#E82127] hover:underline cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {investments.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-xs text-neutral-500">
                      No investments allocated yet. Visit Investment Plans to begin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.productName || 'Investment Record'}
      >
        {selected && selectedValuation && (
          <div className="space-y-4 text-sm text-[#111111]">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
              <div>
                <span className="text-neutral-500 block">Investment ID</span>
                <span className="font-mono font-semibold text-[#111111] break-all">
                  {selected.investmentId}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block">Status</span>
                <div className="mt-0.5">
                  <StatusBadge status={selected.status} />
                </div>
              </div>
              <div>
                <span className="text-neutral-500 block">Principal</span>
                <span className="font-bold text-[#111111]">{formatCurrency(selected.principalAmount)}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">Current Live Value</span>
                <span className="font-bold text-[#111111]">
                  {formatCurrency(selectedValuation.currentValue)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block">Entry TSLA Benchmark</span>
                <span className="font-semibold text-[#111111]">
                  {selectedValuation.entryPrice ? formatCurrency(selectedValuation.entryPrice) : '—'}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block">Maturity Date</span>
                <span className="font-semibold text-[#111111]">
                  {formatShortDate(selected.maturityDate)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1 text-neutral-700">
              <p className="font-semibold text-[#111111]">Live Plan Valuation Formula</p>
              <p>
                Plan Sensitivity: <strong>{selectedValuation.participationRate.toFixed(2)}x TSLA</strong>{' '}
                | Live TSLA:{' '}
                <strong>
                  {selectedValuation.livePrice ? formatCurrency(selectedValuation.livePrice) : '—'}
                </strong>
              </p>
              <p>
                Live Return:{' '}
                <strong
                  className={
                    selectedValuation.totalPnl >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }
                >
                  {selectedValuation.totalPnl >= 0 ? '+' : ''}
                  {formatCurrency(selectedValuation.totalPnl)} ({selectedValuation.planReturnPct.toFixed(2)}%)
                </strong>
              </p>
            </div>

            <div className="text-xs space-y-1">
              <p className="font-semibold text-[#111111]">Applicable Methodology</p>
              <p className="text-neutral-600">{selected.returnMethodology}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#111111]">Verified Adjustment Records</p>
              {(selected.performanceRecords || []).length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Valuation tracks live TSLA movement automatically; no manual adjustments recorded.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selected.performanceRecords.map((rec, i) => (
                    <div
                      key={`${rec.date}-${i}`}
                      className="p-2.5 rounded-lg border border-neutral-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-medium text-[#111111]">{rec.note}</p>
                        <p className="text-neutral-500">{formatShortDate(rec.date)}</p>
                      </div>
                      <span
                        className={`font-bold tabular-nums ${
                          rec.deltaAmount >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {rec.deltaAmount >= 0 ? '+' : ''}
                        {formatCurrency(rec.deltaAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
