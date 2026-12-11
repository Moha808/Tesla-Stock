import { useEffect, useState, useCallback, useRef } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { RefreshCw, TrendingUp, TrendingDown, AlertCircle, Clock, Activity, Radio } from 'lucide-react';
import { fetchTeslaMarketData, subscribeTeslaLiveTrades } from '../../services/marketService';
import { formatCurrency, formatDateTime } from '../../services/validation';

const RANGES = [
  { id: '1d', label: '1D' },
  { id: '5d', label: '5D' },
  { id: '1mo', label: '1M' },
  { id: '3mo', label: '3M' },
  { id: '6mo', label: '6M' },
  { id: '1y', label: '1Y' },
];

const LIVE_POLL_INTERVAL_MS = 10000;

export default function TeslaMarketWidget({ compact = false, defaultRange = '1d' }) {
  const [range, setRange] = useState(defaultRange);
  const [liveEnabled, setLiveEnabled] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const hasDataRef = useRef(false);
  const requestSeqRef = useRef(0);

  const loadMarket = useCallback(
    async ({ silent = false } = {}) => {
      const seq = ++requestSeqRef.current;
      if (!silent && !hasDataRef.current) {
        setState({ status: 'loading', data: null, error: null });
      } else {
        setRefreshing(true);
      }

      const res = await fetchTeslaMarketData({ range });
      // Ignore stale responses if the user switched ranges before this request finished
      if (seq !== requestSeqRef.current) return;

      setRefreshing(false);
      if (res.status === 'available' && res.data) {
        hasDataRef.current = true;
        setState({ status: 'available', data: res.data, error: null });
        setLastSyncedAt(new Date().toISOString());
      } else if (!hasDataRef.current) {
        setState({
          status: res.status || 'unavailable',
          data: null,
          error: res.error || 'TSLA market data is currently unavailable.',
        });
      }
    },
    [range]
  );

  useEffect(() => {
    loadMarket({ silent: false });
  }, [loadMarket]);

  // Real-time 10s background polling + tab visibility sync
  useEffect(() => {
    if (!liveEnabled) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadMarket({ silent: true });
      }
    }, LIVE_POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadMarket({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [liveEnabled, loadMarket]);

  // Optional tick-level WebSocket stream when VITE_FINNHUB_API_KEY is configured
  useEffect(() => {
    if (!liveEnabled) return undefined;
    return subscribeTeslaLiveTrades(({ price, timestamp }) => {
      setState((prev) => {
        if (prev.status !== 'available' || !prev.data) return prev;
        const prevClose = prev.data.previousClose;
        const change =
          typeof prevClose === 'number' ? Number((price - prevClose).toFixed(2)) : prev.data.change;
        const percentageChange =
          typeof prevClose === 'number' && prevClose > 0
            ? Number(((change / prevClose) * 100).toFixed(2))
            : prev.data.percentageChange;
        const nextHistory = [...(prev.data.history || [])];
        if (nextHistory.length > 0 && range === '1d') {
          const timeLabel = new Date(timestamp).toLocaleTimeString('en-US', {
            timeZone: 'America/New_York',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
          nextHistory[nextHistory.length - 1] = {
            ...nextHistory[nextHistory.length - 1],
            date: timeLabel,
            close: price,
          };
        }
        return {
          ...prev,
          data: {
            ...prev.data,
            price,
            change,
            percentageChange,
            timestamp,
            history: nextHistory,
          },
        };
      });
      setLastSyncedAt(new Date().toISOString());
    });
  }, [liveEnabled, range]);

  const data = state.data;
  const isPositive = (data?.change ?? 0) >= 0;
  const strokeColor = isPositive ? '#16A34A' : '#E82127';

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden min-w-0">
      <div className="p-6 border-b border-neutral-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-md bg-[#111111] text-white font-mono text-xs font-semibold tracking-wider">
              NASDAQ: TSLA
            </span>
            <span className="text-xs font-medium text-neutral-500">
              {data?.marketStatus || 'Live Market Feed'}
            </span>
            <button
              type="button"
              onClick={() => setLiveEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                liveEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-neutral-100 text-neutral-600 border-neutral-200'
              }`}
              title="Toggle 10-second automatic real-time updates"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  liveEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'
                }`}
              />
              <Radio className="w-3 h-3" />
              {liveEnabled ? 'LIVE • 10s' : 'PAUSED'}
            </button>
          </div>
          <h3 className="mt-2 text-lg font-bold text-[#111111]">
            Tesla, Inc. (TSLA) Real-Time Stock Chart
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-neutral-50">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  range === r.id
                    ? 'bg-[#111111] text-white'
                    : 'text-neutral-600 hover:text-[#111111]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => loadMarket({ silent: false })}
            disabled={state.status === 'loading' || refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${state.status === 'loading' || refreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      <div className="p-6">
        {state.status === 'loading' && (
          <div className="py-16 text-center space-y-3" data-testid="market-loading">
            <div className="w-8 h-8 border-2 border-[#111111] border-t-[#E82127] rounded-full animate-spin mx-auto" />
            <p className="text-sm text-neutral-600">Fetching live TSLA market data...</p>
          </div>
        )}

        {(state.status === 'error' || state.status === 'unavailable') && (
          <div
            className="py-12 px-6 rounded-xl bg-neutral-50 border border-neutral-200 text-center space-y-3"
            data-testid="market-unavailable"
          >
            <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
            <h4 className="font-semibold text-[#111111]">
              {state.status === 'error' ? 'Market Data Feed Error' : 'Market Data Temporarily Unavailable'}
            </h4>
            <p className="text-sm text-neutral-600 max-w-lg mx-auto">{state.error}</p>
            <p className="text-xs text-neutral-500 max-w-lg mx-auto">
              Live prices are never fabricated when the upstream market feed is unreachable.
            </p>
            <button
              type="button"
              onClick={() => {
                hasDataRef.current = false;
                loadMarket({ silent: false });
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-medium hover:bg-[#E82127] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Market Feed
            </button>
          </div>
        )}

        {state.status === 'available' && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-xs text-neutral-500">Latest TSLA Price</p>
                <p className="mt-1 text-2xl font-bold text-[#111111] tabular-nums">
                  {formatCurrency(data.price)}
                </p>
                {data.previousClose ? (
                  <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                    Prev Close: {formatCurrency(data.previousClose)}
                  </p>
                ) : null}
              </div>
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-xs text-neutral-500">Session Change</p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums flex items-center gap-1.5 ${
                    isPositive ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {isPositive ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                  {isPositive ? '+' : ''}
                  {formatCurrency(data.change)}
                </p>
                {data.dayLow && data.dayHigh ? (
                  <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                    Range: {formatCurrency(data.dayLow)} – {formatCurrency(data.dayHigh)}
                  </p>
                ) : null}
              </div>
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-xs text-neutral-500">Percentage Move</p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    isPositive ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {isPositive ? '+' : ''}
                  {Number(data.percentageChange).toFixed(2)}%
                </p>
                {data.volume ? (
                  <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                    Vol: {Number(data.volume).toLocaleString()}
                  </p>
                ) : null}
              </div>
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-xs text-neutral-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Last Synced
                </p>
                <p className="mt-1 text-xs font-medium text-[#111111]">
                  {formatDateTime(lastSyncedAt || data.timestamp)}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 truncate">{data.source}</p>
              </div>
            </div>

            {data.history && data.history.length > 0 ? (
              <div className={compact ? 'h-64' : 'h-80'}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={data.history} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="tslaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={strokeColor} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={28}
                    />
                    <YAxis
                      domain={[(min) => Math.floor(min - 1), (max) => Math.ceil(max + 1)]}
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v}`}
                      width={62}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111111',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [formatCurrency(val), 'TSLA']}
                    />
                    {typeof data.previousClose === 'number' && range === '1d' && (
                      <ReferenceLine
                        y={data.previousClose}
                        stroke="#9CA3AF"
                        strokeDasharray="4 4"
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="close"
                      stroke={strokeColor}
                      strokeWidth={2.2}
                      fill="url(#tslaGrad)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-neutral-50 text-center text-xs text-neutral-500 flex items-center justify-center gap-2">
                <Activity className="w-4 h-4" />
                Historical candle series not provided by the active quote source.
              </div>
            )}

            <p className="text-[11px] text-neutral-500 border-t border-neutral-100 pt-3 leading-relaxed">
              Market Data Disclaimer: TSLA quotes and charts are retrieved from {data.source} for
              informational benchmarking. Market hours and exchange delays may apply.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
