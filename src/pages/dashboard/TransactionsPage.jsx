import { useEffect, useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [queryText, setQueryText] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = platformService.subscribeUserDashboard((d) => {
      setTransactions(d.transactions || []);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.transactionType !== typeFilter) return false;
      if (!queryText.trim()) return true;
      const q = queryText.toLowerCase();
      return (
        tx.transactionId?.toLowerCase().includes(q) ||
        tx.reference?.toLowerCase().includes(q) ||
        tx.transactionType?.toLowerCase().includes(q)
      );
    });
  }, [transactions, queryText, typeFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Transaction Ledger</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Immutable record of deposits, allocations, reservations, and settlements.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by transaction ID, reference, or type..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
        >
          <option value="all">All Types</option>
          <option value="deposit_request">Deposit Request</option>
          <option value="deposit_credited">Deposit Credited</option>
          <option value="deposit_rejected">Deposit Rejected</option>
          <option value="investment_allocation">Investment Allocation</option>
          <option value="investment_settled">Investment Settled</option>
          <option value="withdrawal_reserved">Withdrawal Reserved</option>
          <option value="withdrawal_completed">Withdrawal Completed</option>
          <option value="withdrawal_refunded">Withdrawal Refunded</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-neutral-500">Loading ledger...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-6 py-3">Tx ID</th>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-6 py-3">Reference</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((tx) => (
                  <tr key={tx.transactionId}>
                    <td className="px-6 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-neutral-500">{tx.transactionId}</td>
                    <td className="px-6 py-3.5 font-medium text-[#111111] capitalize">
                      {String(tx.transactionType || '').replace(/_/g, ' ')}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-neutral-500">{tx.reference}</td>
                    <td className="px-6 py-3.5 font-semibold tabular-nums">{formatCurrency(tx.amount)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={tx.status} />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-xs text-neutral-500">
                      No matching transactions found.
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
