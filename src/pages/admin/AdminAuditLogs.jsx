import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';

export default function AdminAuditLogs() {
  const [tab, setTab] = useState('audit');
  const [data, setData] = useState({
    auditLogs: [],
    transactions: [],
    deposits: [],
    withdrawals: [],
    supportTickets: [],
  });

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard(setData);
    return () => unsub();
  }, []);

  function exportCsv(rows, filename) {
    if (!rows || rows.length === 0) return;
    const keys = Object.keys(rows[0]);
    const csv = [
      keys.join(','),
      ...rows.map((r) =>
        keys
          .map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function resolveTicket(ticketId) {
    await platformService.adminResolveTicket(ticketId, 'resolved');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Reports &amp; Audit Logs</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Immutable administrator action trail, financial ledger reports, and support tickets.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportCsv(
              tab === 'transactions'
                ? data.transactions
                : tab === 'deposits'
                  ? data.deposits
                  : tab === 'withdrawals'
                    ? data.withdrawals
                    : data.auditLogs,
              `voltedge_${tab}_report.csv`
            )
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['audit', 'Admin Audit Logs'],
          ['transactions', 'All Transactions'],
          ['deposits', 'Deposit Report'],
          ['withdrawals', 'Withdrawal Report'],
          ['tickets', 'Support Tickets'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === id
                ? 'bg-[#111111] text-white'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        {tab === 'audit' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-6 py-3">Admin</th>
                  <th className="px-6 py-3">Action</th>
                  <th className="px-6 py-3">Affected User / Record</th>
                  <th className="px-6 py-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(data.auditLogs || []).map((log) => (
                  <tr key={log.logId}>
                    <td className="px-6 py-3.5 whitespace-nowrap">{formatDateTime(log.timestamp)}</td>
                    <td className="px-6 py-3.5 font-mono">{log.administratorId}</td>
                    <td className="px-6 py-3.5 font-semibold uppercase">{log.action}</td>
                    <td className="px-6 py-3.5 font-mono">
                      {log.affectedRecordId || log.affectedUserId || '—'}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-neutral-500 max-w-xs truncate">
                      {JSON.stringify(log.metadata || {})}
                    </td>
                  </tr>
                ))}
                {(data.auditLogs || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                      No administrator audit logs recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'transactions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(data.transactions || []).map((t) => (
                  <tr key={t.transactionId}>
                    <td className="px-6 py-3.5">{formatDateTime(t.createdAt)}</td>
                    <td className="px-6 py-3.5 font-mono">{t.userId}</td>
                    <td className="px-6 py-3.5 capitalize">{t.transactionType.replace(/_/g, ' ')}</td>
                    <td className="px-6 py-3.5 font-bold">{formatCurrency(t.amount)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
                {(data.transactions || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                      No transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'deposits' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Asset</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(data.deposits || []).map((d) => (
                  <tr key={d.depositId}>
                    <td className="px-6 py-3.5">{formatDateTime(d.createdAt)}</td>
                    <td className="px-6 py-3.5 font-mono">{d.userEmail || d.userId}</td>
                    <td className="px-6 py-3.5">{d.asset}</td>
                    <td className="px-6 py-3.5 font-bold">{formatCurrency(d.amount)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={d.status} />
                    </td>
                  </tr>
                ))}
                {(data.deposits || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                      No deposits recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'withdrawals' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Asset</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(data.withdrawals || []).map((w) => (
                  <tr key={w.withdrawalId}>
                    <td className="px-6 py-3.5">{formatDateTime(w.createdAt)}</td>
                    <td className="px-6 py-3.5 font-mono">{w.userEmail || w.userId}</td>
                    <td className="px-6 py-3.5">{w.asset}</td>
                    <td className="px-6 py-3.5 font-bold">{formatCurrency(w.amount)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={w.status} />
                    </td>
                  </tr>
                ))}
                {(data.withdrawals || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                      No withdrawals recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'tickets' && (
          <div className="divide-y divide-neutral-100">
            {(data.supportTickets || []).map((t) => (
              <div key={t.ticketId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-[#111111]">{t.subject}</p>
                  <p className="text-neutral-600 mt-0.5">{t.message}</p>
                  <p className="font-mono text-neutral-400 mt-1">
                    {t.email} • {formatDateTime(t.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={t.status} />
                  {t.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => resolveTicket(t.ticketId)}
                      className="px-3 py-1.5 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
            {(data.supportTickets || []).length === 0 && (
              <div className="p-8 text-center text-xs text-neutral-500">
                No support tickets submitted yet.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
