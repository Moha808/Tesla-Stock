import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  ArrowDownLeft,
  ArrowUpRight,
  PieChart,
  CheckCircle2,
} from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    let autoSeedTriggered = false;
    const unsub = platformService.subscribeAdminDashboard((d) => {
      setData(d);
      setLoading(false);
      if (
        !autoSeedTriggered &&
        !d.error &&
        d.platformConfig?.catalogSeeded !== true &&
        (d.investmentProducts || []).length === 0
      ) {
        autoSeedTriggered = true;
        platformService.adminPublishStarterCatalog({ products: true, crypto: true }).catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  async function handlePublishCatalog() {
    setSeeding(true);
    try {
      await platformService.adminPublishStarterCatalog({ products: true, crypto: true });
    } finally {
      setSeeding(false);
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-neutral-500">Loading admin metrics...</div>;
  }

  const users = data?.users || [];
  const activeUsers = users.filter((u) => u.accountStatus === 'active').length;
  const pendingDeposits = (data?.deposits || []).filter((d) =>
    ['pending', 'under_review'].includes(d.status)
  );
  const approvedDepositsTotal = (data?.deposits || [])
    .filter((d) => d.status === 'approved')
    .reduce((acc, d) => acc + (d.amount || 0), 0);
  const pendingWithdrawals = (data?.withdrawals || []).filter((w) =>
    ['pending', 'under_review', 'approved', 'processing'].includes(w.status)
  );
  const totalInvested = (data?.investments || [])
    .filter((i) => i.status === 'active')
    .reduce((acc, i) => acc + (i.principalAmount || 0), 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111111]">Administrator Overview</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Compliance supervision, queue triage, and immutable audit controls.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/deposits"
            className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127]"
          >
            Review Deposits ({pendingDeposits.length})
          </Link>
          <Link
            to="/admin/withdrawals"
            className="px-4 py-2 rounded-xl border border-neutral-300 bg-white text-[#111111] text-xs font-semibold hover:bg-neutral-50"
          >
            Review Withdrawals ({pendingWithdrawals.length})
          </Link>
        </div>
      </div>

      {data?.error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          <strong>Firestore Permissions Notice:</strong> {data.error}
        </div>
      )}

      {((data?.investmentProducts || []).length === 0 || (data?.cryptoSettings || []).length === 0) && (
        <div className="p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#111111]">Initial Firestore Catalog Setup</h2>
            <p className="text-xs text-neutral-600">
              Publish the 3 Tesla-linked investment products and BTC/ETH/USDT deposit templates to
              Firestore so investors can allocate capital immediately.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handlePublishCatalog}
            className="px-4 py-2.5 rounded-xl bg-[#E82127] text-white text-xs font-semibold hover:bg-[#c81b20] disabled:opacity-50 shrink-0 cursor-pointer"
          >
            {seeding ? 'Publishing...' : 'Publish Starter Catalog'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Total Registered Users" value={users.length} icon={Users} />
        <StatCard title="Active Accounts" value={activeUsers} icon={UserCheck} />
        <StatCard
          title="Pending Deposit Requests"
          value={pendingDeposits.length}
          subtitle="Awaiting manual verification"
          icon={ArrowDownLeft}
          accent
        />
        <StatCard
          title="Approved Deposits Volume"
          value={formatCurrency(approvedDepositsTotal)}
          icon={CheckCircle2}
        />
        <StatCard
          title="Open Withdrawal Requests"
          value={pendingWithdrawals.length}
          subtitle="Pending review or execution"
          icon={ArrowUpRight}
          accent
        />
        <StatCard
          title="Active Investment Allocations"
          value={formatCurrency(totalInvested)}
          icon={PieChart}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111111]">Recent Platform Transactions</h2>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#E82127] hover:underline">
              Full Reports
            </Link>
          </div>
          <div className="divide-y divide-neutral-100">
            {(data?.transactions || []).slice(0, 6).map((tx) => (
              <div key={tx.transactionId} className="px-6 py-3.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#111111] capitalize">
                    {String(tx.transactionType || '').replace(/_/g, ' ')}
                  </p>
                  <p className="font-mono text-neutral-500">
                    {tx.userId} • {formatDateTime(tx.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{formatCurrency(tx.amount)}</span>
                  <StatusBadge status={tx.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111111]">Recent Administrator Audit Logs</h2>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#E82127] hover:underline">
              Inspect All
            </Link>
          </div>
          <div className="divide-y divide-neutral-100">
            {(data?.auditLogs || []).slice(0, 6).map((log) => (
              <div key={log.logId} className="px-6 py-3.5 text-xs space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#111111] uppercase tracking-wide">
                    {log.action}
                  </span>
                  <span className="text-neutral-500">{formatDateTime(log.timestamp)}</span>
                </div>
                <p className="font-mono text-neutral-500">
                  Admin: {log.administratorId} • Target: {log.affectedRecordId || log.affectedUserId || '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
