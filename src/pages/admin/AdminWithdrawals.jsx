import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function AdminWithdrawals() {
  const [data, setData] = useState({ withdrawals: [], transactions: [] });
  const [selected, setSelected] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingReference, setProcessingReference] = useState('');
  const [executionEvidence, setExecutionEvidence] = useState('');
  const [adminConfirmedSensitive, setAdminConfirmedSensitive] = useState(false);
  const [error, setError] = useState('');
  const [pageSuccess, setPageSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard(setData);
    return () => unsub();
  }, []);

  function openModal(w) {
    setSelected(w);
    setRejectionReason(w.rejectionReason || '');
    setProcessingReference(w.processingReference || '');
    setExecutionEvidence(w.executionEvidence || '');
    setAdminConfirmedSensitive(false);
    setError('');
  }

  async function handleReview(decision) {
    if (!selected) return;
    setBusy(true);
    setError('');
    setPageSuccess('');
    try {
      await platformService.adminReviewWithdrawal({
        withdrawalId: selected.withdrawalId,
        decision,
        rejectionReason,
        adminConfirmedSensitive,
      });
      setPageSuccess(
        decision === 'approved'
          ? `Withdrawal ${selected.withdrawalId} approved (${formatCurrency(selected.amount)}).`
          : decision === 'rejected'
            ? `Withdrawal ${selected.withdrawalId} rejected and reserved funds refunded.`
            : `Withdrawal ${selected.withdrawalId} updated.`
      );
      setSelected(null);
    } catch (err) {
      setError(err.message || 'Withdrawal review failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleComplete(status) {
    if (!selected) return;
    setBusy(true);
    setError('');
    setPageSuccess('');
    try {
      await platformService.adminCompleteWithdrawal({
        withdrawalId: selected.withdrawalId,
        status,
        processingReference,
        executionEvidence,
      });
      setPageSuccess(
        status === 'completed'
          ? `Withdrawal ${selected.withdrawalId} marked Completed (${formatCurrency(selected.amount)}).`
          : `Withdrawal ${selected.withdrawalId} marked Processing.`
      );
      setSelected(null);
    } catch (err) {
      setError(err.message || 'Execution update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveAndPayExternally() {
    if (!selected) return;
    setBusy(true);
    setError('');
    setPageSuccess('');
    try {
      await platformService.adminApproveAndCompleteWithdrawal({
        withdrawalId: selected.withdrawalId,
        processingReference,
        executionEvidence,
        adminConfirmedSensitive,
      });
      setPageSuccess(
        `Withdrawal ${selected.withdrawalId} approved & marked paid (${formatCurrency(selected.amount)}).`
      );
      setSelected(null);
    } catch (err) {
      setError(err.message || 'External payout completion failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Withdrawal Management</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Approving a request does not mark it completed. Completion requires a verified settlement
          reference and execution evidence.
        </p>
      </div>

      {pageSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{pageSuccess}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Asset</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Destination</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(data.withdrawals || []).map((w) => (
                <tr key={w.withdrawalId} className="hover:bg-neutral-50/70">
                  <td className="px-6 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                    {formatDateTime(w.createdAt)}
                  </td>
                  <td className="px-6 py-3.5 text-xs">
                    <p className="font-semibold text-[#111111]">{w.userEmail || w.userId}</p>
                    <p className="font-mono text-neutral-400">{w.withdrawalId}</p>
                  </td>
                  <td className="px-6 py-3.5 text-xs font-medium">{w.asset}</td>
                  <td className="px-6 py-3.5 font-bold tabular-nums">{formatCurrency(w.amount)}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-neutral-500 max-w-[160px] truncate">
                    {w.destinationAddress}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={w.status} />
                  </td>
                  <td className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => openModal(w)}
                      className="text-xs font-semibold text-[#E82127] hover:underline cursor-pointer"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
              {(data.withdrawals || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-neutral-500">
                    No withdrawal requests submitted yet. When investors request a payout, it will
                    appear here for review and settlement.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Withdrawal ${selected?.withdrawalId || ''}`}>
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p>
                <strong>User:</strong> {selected.userEmail || selected.userId}
              </p>
              <p>
                <strong>Amount:</strong> {formatCurrency(selected.amount)} ({selected.asset} / {selected.network})
              </p>
              <p className="break-all">
                <strong>Destination:</strong> <span className="font-mono">{selected.destinationAddress}</span>
              </p>
              <p>
                <strong>Current Status:</strong> <StatusBadge status={selected.status} />
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <p className="font-semibold text-[#111111] mb-1.5">User Transaction History Snapshot</p>
              <div className="max-h-32 overflow-y-auto border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                {(data.transactions || [])
                  .filter((t) => t.userId === selected.userId)
                  .slice(0, 6)
                  .map((t) => (
                    <div key={t.transactionId} className="p-2 flex items-center justify-between">
                      <span className="capitalize">{t.transactionType.replace(/_/g, ' ')}</span>
                      <span className="font-semibold">{formatCurrency(t.amount)}</span>
                    </div>
                  ))}
              </div>
            </div>

            {['pending', 'under_review'].includes(selected.status) && (
              <div className="space-y-3 border-t border-neutral-200 pt-3">
                {selected.requiresAdditionalVerification && (
                  <label className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adminConfirmedSensitive}
                      onChange={(e) => setAdminConfirmedSensitive(e.target.checked)}
                      className="accent-[#E82127]"
                    />
                    <span>High-value withdrawal (&ge; $10,000): secondary admin verification confirmed.</span>
                  </label>
                )}

                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    External Payment Reference (to Approve &amp; Mark Paid Now)
                  </label>
                  <input
                    type="text"
                    value={processingReference}
                    onChange={(e) => setProcessingReference(e.target.value)}
                    placeholder="TxID or external payout reference"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Rejection Reason (required if rejecting)
                  </label>
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Reason for rejecting and refunding reserved funds"
                    className="w-full p-2.5 rounded-xl border border-neutral-300"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReview('rejected')}
                    className="px-3.5 py-2 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                  >
                    Reject &amp; Refund
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReview('approved')}
                    className="px-4 py-2 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer"
                  >
                    Approve (Pay Later)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleApproveAndPayExternally}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    Approve &amp; Mark Paid Outside Site
                  </button>
                </div>
              </div>
            )}

            {['approved', 'processing'].includes(selected.status) && (
              <div className="space-y-3 border-t border-neutral-200 pt-3">
                <p className="font-semibold text-[#111111]">Record Payment Execution</p>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Processing / Blockchain Settlement Reference *
                  </label>
                  <input
                    type="text"
                    value={processingReference}
                    onChange={(e) => setProcessingReference(e.target.value)}
                    placeholder="On-chain TxID or settlement reference"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Execution Evidence Notes
                  </label>
                  <input
                    type="text"
                    value={executionEvidence}
                    onChange={(e) => setExecutionEvidence(e.target.value)}
                    placeholder="Explorer confirmation or custody batch ID"
                    className="w-full p-2.5 rounded-xl border border-neutral-300"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleComplete('processing')}
                    className="px-3.5 py-2 rounded-lg border border-neutral-300 font-semibold cursor-pointer"
                  >
                    Mark Processing
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleComplete('completed')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    Mark Completed (Verified Execution)
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
