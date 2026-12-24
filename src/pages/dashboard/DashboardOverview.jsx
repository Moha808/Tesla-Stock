import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Banknote,
  PieChart as PieIcon,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  Info,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { platformService } from '../../services/platformService';
import { fetchTeslaMarketData, subscribeTeslaLiveTrades } from '../../services/marketService';
import { computeLiveInvestmentValuation } from '../../services/investmentValuation';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatDateTime, formatShortDate } from '../../services/validation';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

const PIE_COLORS_LIGHT = ['#E82127', '#111111', '#525252', '#9CA3AF'];
const PIE_COLORS_DARK = ['#E82127', '#F5F5F5', '#A3A3A3', '#525252'];

function formatCompactAxisUsd(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '$0';
  if (Math.abs(num) >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
  if (Math.abs(num) >= 1_000) return `$${(num / 1_000).toFixed(0)}k`;
  return `$${num}`;
}

export default function DashboardOverview() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [data, setData] = useState(null);
  const [marketData, setMarketData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dismissedDepositId, setDismissedDepositId] = useState('');

  useEffect(() => {
    const unsub = platformService.subscribeUserDashboard((d) => {
      setData(d);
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

  const liveStats = useMemo(() => {
    const invs = data?.investments || [];
    let liveActiveValue = 0;
    let liveUnrealizedPnl = 0;
    let activePrincipal = 0;
    let activeCount = 0;

    for (const inv of invs) {
      if (inv.status === 'active' || inv.status === 'pending') {
        const val = computeLiveInvestmentValuation(inv, marketData);
        liveActiveValue += val.currentValue;
        liveUnrealizedPnl += val.totalPnl;
        activePrincipal += Number(inv.principalAmount || 0);
        activeCount += 1;
      }
    }

    return {
      liveActiveValue: Number(liveActiveValue.toFixed(2)),
      liveUnrealizedPnl: Number(liveUnrealizedPnl.toFixed(2)),
      activePrincipal: Number(activePrincipal.toFixed(2)),
      activeCount,
    };
  }, [data?.investments, marketData]);

  const charts = useMemo(() => {
    if (!data) return { portfolioHistory: [], allocation: [], depositChart: [], withdrawalChart: [] };

    const capitalEvents = [
      ...(data.transactions || [])
        .filter((t) => t.status === 'completed' && (t.transactionType === 'deposit_credited' || t.transactionType === 'withdrawal_completed'))
        .map((tx) => ({
          sortTime: new Date(tx.createdAt || 0).getTime(),
          date: formatShortDate(tx.createdAt),
          delta: tx.transactionType === 'deposit_credited' ? Number(tx.amount || 0) : -Number(tx.amount || 0),
        })),
      ...(data.manualTransactions || []).map((m) => {
        const rawDate = m.transactionDate || m.createdAt;
        return {
          sortTime: new Date(rawDate || 0).getTime(),
          date: formatShortDate(rawDate),
          delta: Number(m.amount || 0),
        };
      }),
    ].sort((a, b) => a.sortTime - b.sortTime);

    let runningCashAndInvested = 0;
    const portfolioHistory = capitalEvents.map((ev) => {
      runningCashAndInvested = Math.max(0, runningCashAndInvested + ev.delta);
      return {
        date: ev.date,
        recordedCapital: Number(runningCashAndInvested.toFixed(2)),
      };
    });

    const allocMap = new Map();
    for (const inv of data.investments || []) {
      if (inv.status === 'active' || inv.status === 'pending') {
        const val = computeLiveInvestmentValuation(inv, marketData);
        allocMap.set(inv.productName, (allocMap.get(inv.productName) || 0) + val.currentValue);
      }
    }
    const allocation = Array.from(allocMap.entries()).map(([name, value]) => ({
      name,
      value: Number(value.toFixed(2)),
    }));

    const depositChart = [
      ...(data.deposits || []).map((d) => ({
        sortTime: new Date(d.createdAt || 0).getTime(),
        date: formatShortDate(d.createdAt),
        amount: Number(d.amount || 0),
        currency: d.asset || 'USD',
        sourceLabel: d.asset ? `${d.asset} Deposit` : 'Deposit',
        status: d.status,
      })),
      ...(data.manualTransactions || []).map((m) => {
        const rawDate = m.transactionDate || m.createdAt;
        return {
          sortTime: new Date(rawDate || 0).getTime(),
          date: formatShortDate(rawDate),
          amount: Number(m.amount || 0),
          currency: m.currency || 'USDT',
          sourceLabel: `${m.currency || 'USDT'} (Manual History)`,
          status: 'manual',
        };
      }),
    ].sort((a, b) => a.sortTime - b.sortTime);

    const withdrawalChart = [...(data.withdrawals || [])]
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((w) => ({
        date: formatShortDate(w.createdAt),
        amount: Number(w.amount || 0),
        status: w.status,
      }));

    return { portfolioHistory, allocation, depositChart, withdrawalChart };
  }, [data, marketData]);

  const pieColors = isDark ? PIE_COLORS_DARK : PIE_COLORS_LIGHT;
  const gridStroke = isDark ? '#2A2A2A' : '#E5E7EB';
  const tickColor = isDark ? '#A3A3A3' : '#6B7280';
  const pieStroke = isDark ? '#141414' : '#FFFFFF';
  const tooltipContentStyle = {
    backgroundColor: isDark ? '#1A1A1A' : '#FFFFFF',
    border: isDark ? '1px solid #333333' : '1px solid #E5E7EB',
    borderRadius: '0.75rem',
    color: isDark ? '#F5F5F5' : '#111111',
    fontSize: '12px',
  };
  const tooltipItemStyle = {
    color: isDark ? '#F5F5F5' : '#111111',
  };

  const latestApprovedDeposit = useMemo(
    () => (data?.deposits || []).find((d) => d.status === 'approved') || null,
    [data?.deposits]
  );

  if (loading) {
    return <div className="py-16 text-center text-sm text-neutral-500">Loading dashboard ledger...</div>;
  }

  const p = data?.profile && Object.keys(data.profile).length > 0 ? data.profile : user || {};
  const depositStorageKey = latestApprovedDeposit
    ? `voltedge_dismissed_deposit_${user?.uid || p.uid || 'user'}_${latestApprovedDeposit.depositId}`
    : '';
  const showDepositSuccess =
    Boolean(latestApprovedDeposit) &&
    dismissedDepositId !== latestApprovedDeposit.depositId &&
    (typeof localStorage === 'undefined' || !localStorage.getItem(depositStorageKey));

  function dismissDepositBanner() {
    if (!latestApprovedDeposit) return;
    setDismissedDepositId(latestApprovedDeposit.depositId);
    try {
      localStorage.setItem(depositStorageKey, '1');
    } catch {
      // ignore storage errors
    }
  }
  const activePortfolioValue =
    liveStats.activeCount > 0 ? liveStats.liveActiveValue : p.activeInvestmentValue || 0;
  const computedTotalBalance =
    (p.availableBalance || 0) + (p.reservedBalance || 0) + activePortfolioValue;
  const totalAccountBalance =
    typeof p.totalAccountBalance === 'number' && Number.isFinite(p.totalAccountBalance)
      ? p.totalAccountBalance
      : computedTotalBalance;
  const combinedPerformance = (p.realizedPerformance || 0) + liveStats.liveUnrealizedPnl;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111111]">Portfolio Overview</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Account: <span className="font-mono text-[#111111]">{p.email || user?.email}</span>
            {marketData?.price ? ` • Live TSLA: ${formatCurrency(marketData.price)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/dashboard/deposit"
            className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127] transition-colors"
          >
            Submit Deposit
          </Link>
          <Link
            to="/dashboard/plans"
            className="px-4 py-2 rounded-xl border border-neutral-300 bg-white text-[#111111] text-xs font-semibold hover:bg-neutral-50"
          >
            Browse Plans
          </Link>
        </div>
      </div>

      {p.role === 'admin' && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Administrator Session Active:</strong> You are currently signed in as an
          administrator (<span className="font-mono">{p.email}</span>). Because browser tabs share a
          single login session, open an Incognito/private window or log out and sign in as the
          investor to view that investor&apos;s balance.
        </div>
      )}

      {data?.error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          <strong>Database Sync Warning:</strong> {data.error}
        </div>
      )}

      {showDepositSuccess && latestApprovedDeposit && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <div>
              <p className="font-bold text-sm">
                Deposit Successful — {formatCurrency(latestApprovedDeposit.amount)} Credited
              </p>
              <p className="mt-0.5">
                Your {latestApprovedDeposit.asset || 'crypto'} deposit has been verified and added
                to your available balance ({formatDateTime(latestApprovedDeposit.reviewedAt || latestApprovedDeposit.createdAt)}).
                {latestApprovedDeposit.verificationNotes
                  ? ` Note: ${latestApprovedDeposit.verificationNotes}`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissDepositBanner}
            aria-label="Dismiss deposit notification"
            className="p-1 rounded-lg hover:bg-emerald-100/60 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 6 Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Total Account Balance"
          value={formatCurrency(totalAccountBalance)}
          subtitle="Available + Reserved + Live Investment Value"
          icon={Wallet}
          accent
        />
        <StatCard
          title="Available Balance"
          value={formatCurrency(p.availableBalance || 0)}
          subtitle={
            (p.reservedBalance || 0) > 0
              ? `${formatCurrency(p.reservedBalance)} reserved for pending withdrawals`
              : 'Ready for allocation or withdrawal'
          }
          icon={Banknote}
        />
        <StatCard
          title="Active Investment Value"
          value={formatCurrency(activePortfolioValue)}
          subtitle={`${liveStats.activeCount} active plan(s) • Principal ${formatCurrency(
            liveStats.activePrincipal
          )}`}
          icon={PieIcon}
        />
        <StatCard
          title="Total Approved Deposits"
          value={formatCurrency(p.totalDeposited || 0)}
          subtitle="Credited after administrator verification"
          icon={ArrowDownLeft}
        />
        <StatCard
          title="Total Completed Withdrawals"
          value={formatCurrency(p.totalWithdrawn || 0)}
          subtitle="Settled with verified execution reference"
          icon={ArrowUpRight}
        />
        <StatCard
          title="Live Plan Performance"
          value={`${combinedPerformance >= 0 ? '+' : ''}${formatCurrency(combinedPerformance)}`}
          subtitle={
            liveStats.activeCount === 0
              ? 'Allocate available funds to an Investment Plan to track live TSLA P&L'
              : marketData?.price
                ? `Realized: ${formatCurrency(p.realizedPerformance || 0)} | Live P&L: ${
                    liveStats.liveUnrealizedPnl >= 0 ? '+' : ''
                  }${formatCurrency(liveStats.liveUnrealizedPnl)} • TSLA ${marketData.marketStatus || 'Feed'}`
                : 'Awaiting live TSLA market feed'
          }
          icon={TrendingUp}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 min-w-0">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h2 className="text-base font-bold text-[#111111]">Recorded Capital History</h2>
              <p className="text-xs text-neutral-500">Historical ledger records only (non-projected)</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-neutral-100 text-neutral-600 shrink-0">
              <Info className="w-3 h-3" /> Historical DB
            </span>
          </div>
          {charts.portfolioHistory.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-neutral-500">
              No completed ledger capital events recorded yet.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={charts.portfolioHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis
                    width={56}
                    tick={{ fontSize: 11, fill: tickColor }}
                    tickFormatter={formatCompactAxisUsd}
                  />
                  <Tooltip
                    contentStyle={tooltipContentStyle}
                    itemStyle={tooltipItemStyle}
                    formatter={(v) => [formatCurrency(v), 'Recorded Capital']}
                  />
                  <Area
                    type="monotone"
                    dataKey="recordedCapital"
                    stroke="#E82127"
                    fill="#E82127"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 min-w-0">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#111111]">Investment Allocation</h2>
            <p className="text-xs text-neutral-500">Live valuation across active investment sleeves</p>
          </div>
          {charts.allocation.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-neutral-500">
              No active investments allocated yet.
            </div>
          ) : (
            <div className="min-h-56 flex flex-col sm:flex-row items-center gap-4 overflow-hidden">
              <div className="w-full sm:w-[44%] h-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={charts.allocation}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={3}
                      stroke={pieStroke}
                      strokeWidth={2}
                    >
                      {charts.allocation.map((entry, idx) => (
                        <Cell key={entry.name} fill={pieColors[idx % pieColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      itemStyle={tooltipItemStyle}
                      formatter={(v) => formatCurrency(v)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:flex-1 min-w-0 space-y-2.5 text-xs">
                {charts.allocation.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: pieColors[idx % pieColors.length] }}
                      />
                      <span className="truncate text-neutral-700" title={item.name}>
                        {item.name}
                      </span>
                    </div>
                    <span className="font-semibold text-[#111111] tabular-nums shrink-0">
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 min-w-0">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#111111]">Deposit History</h2>
            <p className="text-xs text-neutral-500">Submitted deposits &amp; manual history records</p>
          </div>
          {charts.depositChart.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-neutral-500">
              No deposit records found.
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={charts.depositChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis
                    width={56}
                    tick={{ fontSize: 11, fill: tickColor }}
                    tickFormatter={formatCompactAxisUsd}
                  />
                  <Tooltip
                    contentStyle={tooltipContentStyle}
                    itemStyle={tooltipItemStyle}
                    formatter={(v, _name, props) => [
                      props?.payload?.currency === 'BTC'
                        ? `${v} BTC`
                        : formatCurrency(v),
                      props?.payload?.sourceLabel || 'Deposit',
                    ]}
                  />
                  <Bar dataKey="amount" fill="#16A34A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 min-w-0">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#111111]">Withdrawal History</h2>
            <p className="text-xs text-neutral-500">Recorded withdrawal requests</p>
          </div>
          {charts.withdrawalChart.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-neutral-500">
              No withdrawal records found.
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={charts.withdrawalChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis
                    width={56}
                    tick={{ fontSize: 11, fill: tickColor }}
                    tickFormatter={formatCompactAxisUsd}
                  />
                  <Tooltip
                    contentStyle={tooltipContentStyle}
                    itemStyle={tooltipItemStyle}
                    formatter={(v) => [formatCurrency(v), 'Withdrawal']}
                  />
                  <Bar dataKey="amount" fill="#E82127" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#111111]">Recent Ledger Activity</h2>
          <Link to="/dashboard/transactions" className="text-xs font-semibold text-[#E82127] hover:underline">
            View Full Ledger
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Reference</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(data?.transactions || []).slice(0, 6).map((tx) => (
                <tr key={tx.transactionId} className="hover:bg-neutral-50/60">
                  <td className="px-6 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                    {formatDateTime(tx.createdAt)}
                  </td>
                  <td className="px-6 py-3.5 font-medium text-[#111111] capitalize">
                    {String(tx.transactionType || '').replace(/_/g, ' ')}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-neutral-500">{tx.reference}</td>
                  <td className="px-6 py-3.5 font-semibold text-[#111111] tabular-nums">
                    {formatCurrency(tx.amount)}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={tx.status} />
                  </td>
                </tr>
              ))}
              {(!data?.transactions || data.transactions.length === 0) && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-xs text-neutral-500">
                    No transactions recorded yet.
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
