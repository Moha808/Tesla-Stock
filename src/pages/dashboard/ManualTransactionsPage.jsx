import { useEffect, useState } from 'react';
import { platformService } from '../../services/platformService';

export default function ManualTransactionsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = platformService.subscribeUserDashboard((dash) => {
      setRecords(dash.manualTransactions || []);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Manual Transaction History</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          View BTC &amp; USDT transaction records recorded for your account. Your automatic ledger
          remains under Transactions.
        </p>
      </div>

      {/* Saved Manual Transaction History Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-[#111111]">Recorded Manual Transactions</h2>
        </div>
        {loading ? (
          <div className="p-10 text-center text-sm text-neutral-500">Loading manual history...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Date of Transaction</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Currency</th>
                  <th className="px-6 py-3">Description</th>
                  <th className="px-6 py-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {records.map((rec) => (
                  <tr key={rec.recordId || rec.id} className="hover:bg-neutral-50/70">
                    <td className="px-6 py-3.5 text-xs font-mono whitespace-nowrap">
                      {rec.transactionDate}
                    </td>
                    <td className="px-6 py-3.5 font-bold tabular-nums">{rec.amount}</td>
                    <td className="px-6 py-3.5 font-semibold text-[#111111]">{rec.currency}</td>
                    <td className="px-6 py-3.5 text-xs text-neutral-600">
                      {rec.description || '—'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-neutral-500 capitalize">
                      {String(rec.source || 'admin_manual').replace(/_/g, ' ')}
                    </td>
                  </tr>
                ))}
                {records.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-xs text-neutral-500">
                      No manual transaction history records yet. Entries added by the administrator
                      or uploaded via CSV/PDF will appear here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
