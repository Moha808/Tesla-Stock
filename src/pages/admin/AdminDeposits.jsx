import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function AdminDeposits() {
  const [deposits, setDeposits] = useState([]);
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState({
    networkVerified: false,
    amountVerified: false,
    addressVerified: false,
    confirmationsVerified: false,
  });
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [pageSuccess, setPageSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard((res) => {
      setDeposits(res.deposits || []);
    });
    return () => unsub();
  }, []);

  function openReview(dep) {
    setSelected(dep);
    setNotes(dep.verificationNotes || '');
    setChecklist({
      networkVerified: false,
      amountVerified: false,
      addressVerified: false,
      confirmationsVerified: false,
    });
    setFeedback({ type: '', text: '' });
  }

  async function handleDecision(decision) {
    if (!selected) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    setPageSuccess('');
    try {
      await platformService.adminReviewDeposit({
        depositId: selected.depositId,
        decision,
        verificationNotes: notes,
        checklist,
      });
      const label =
        decision === 'approved'
          ? `Deposit Successful: Approved ${formatCurrency(selected.amount)} for ${selected.userEmail || selected.userId} and credited their available balance.`
          : decision === 'rejected'
            ? `Deposit ${selected.depositId} rejected.`
            : `Deposit ${selected.depositId} marked Under Review.`;
      setPageSuccess(label);
      setSelected(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Review action failed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Deposit Management</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Independently verify network, token, amount, destination address, and confirmations before
          crediting any account.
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
                <th className="px-6 py-3">Asset / Net</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Tx Hash</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {deposits.map((d) => (
                <tr key={d.depositId} className="hover:bg-neutral-50/70">
                  <td className="px-6 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                    {formatDateTime(d.createdAt)}
                  </td>
                  <td className="px-6 py-3.5 text-xs">
                    <p className="font-semibold text-[#111111]">{d.userEmail || d.userId}</p>
                    <p className="font-mono text-neutral-400">{d.depositId}</p>
                  </td>
                  <td className="px-6 py-3.5 text-xs font-medium">
                    {d.asset} ({d.network})
                  </td>
                  <td className="px-6 py-3.5 font-bold tabular-nums">{formatCurrency(d.amount)}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-neutral-500 max-w-[160px] truncate">
                    {d.transactionHash}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => openReview(d)}
                      className="text-xs font-semibold text-[#E82127] hover:underline cursor-pointer"
                    >
                      {['pending', 'under_review'].includes(d.status) ? 'Verify' : 'Inspect'}
                    </button>
                  </td>
                </tr>
              ))}
              {deposits.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-neutral-500">
                    No deposit requests submitted yet. Once investors submit a BTC or USDT hash or
                    you credit a deposit under User Management, records will appear here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Deposit ${selected?.depositId || ''}`}>
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
              <p>
                <strong>Depositor:</strong> {selected.userEmail || selected.userId}
              </p>
              <p>
                <strong>Amount:</strong> {formatCurrency(selected.amount)} ({selected.asset})
              </p>
              <p>
                <strong>Network:</strong> {selected.network}
              </p>
              <p className="break-all">
                <strong>Destination:</strong> <span className="font-mono">{selected.destinationAddress}</span>
              </p>
              <p className="break-all">
                <strong>Tx Hash:</strong> <span className="font-mono">{selected.transactionHash}</span>
              </p>
            </div>

            {selected.proofUrl && (
              <div className="space-y-1">
                <p className="font-semibold text-[#111111]">Uploaded Receipt Proof</p>
                {selected.proofUrl.startsWith('data:image') || /\.(png|jpe?g|webp)/i.test(selected.proofUrl) ? (
                  <img
                    src={selected.proofUrl}
                    alt="Deposit receipt"
                    className="max-h-48 rounded-lg border border-neutral-200"
                  />
                ) : (
                  <a
                    href={selected.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#E82127] underline font-medium"
                  >
                    Open Receipt Document
                  </a>
                )}
              </div>
            )}

            {feedback.text && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
            )}

            {['pending', 'under_review'].includes(selected.status) ? (
              <>
                <div className="space-y-2 p-3.5 rounded-xl border border-neutral-200">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#111111]">
                      Independent Verification Checklist (Required for Approval)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist({
                          networkVerified: true,
                          amountVerified: true,
                          addressVerified: true,
                          confirmationsVerified: true,
                        })
                      }
                      className="text-[11px] font-semibold text-[#E82127] hover:underline cursor-pointer shrink-0"
                    >
                      Confirm All 4
                    </button>
                  </div>
                  {[
                    ['networkVerified', 'Network & token standard match configured destination'],
                    ['amountVerified', 'Received on-chain amount matches USD equivalent'],
                    ['addressVerified', 'Destination address matches admin-configured wallet'],
                    ['confirmationsVerified', 'Sufficient blockchain confirmations verified'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer text-neutral-700">
                      <input
                        type="checkbox"
                        checked={checklist[key]}
                        onChange={(e) => setChecklist({ ...checklist, [key]: e.target.checked })}
                        className="accent-[#E82127]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Verification Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Record block explorer reference or rejection rationale..."
                    className="w-full p-2.5 rounded-xl border border-neutral-300"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('under_review')}
                    className="px-3.5 py-2 rounded-lg border border-neutral-300 font-semibold cursor-pointer"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('rejected')}
                    className="px-3.5 py-2 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                  >
                    Reject Deposit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve &amp; Credit Ledger
                  </button>
                </div>
              </>
            ) : (
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                <p>
                  <strong>Final Status:</strong> <StatusBadge status={selected.status} />
                </p>
                <p className="mt-1">
                  <strong>Reviewed By:</strong> {selected.reviewedBy || '—'}
                </p>
                <p className="mt-1">
                  <strong>Notes:</strong> {selected.verificationNotes || '—'}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
