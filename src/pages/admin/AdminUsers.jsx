import { useEffect, useState, useMemo } from 'react';
import { Search, PlusCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function AdminUsers() {
  const [data, setData] = useState({ users: [], transactions: [] });
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditAsset, setCreditAsset] = useState('USDT');
  const [creditNote, setCreditNote] = useState('');
  const [editAvailableBalance, setEditAvailableBalance] = useState('0');
  const [editTotalDeposited, setEditTotalDeposited] = useState('0');
  const [editTotalAccountBalance, setEditTotalAccountBalance] = useState('0');
  const [editBalanceNote, setEditBalanceNote] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [pageSuccess, setPageSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard((res) => {
      setData(res);
      setSelected((prev) =>
        prev
          ? res.users.find((u) => (u.uid || u.id) === (prev.uid || prev.id)) || prev
          : null
      );
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.users || [];
    return (data.users || []).filter(
      (u) =>
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.uid?.toLowerCase().includes(q)
    );
  }, [data.users, search]);

  function openUserModal(u) {
    setSelected(u);
    setCreditAmount('');
    setCreditAsset('USDT');
    setCreditNote('');
    setEditAvailableBalance(String(u.availableBalance ?? 0));
    setEditTotalDeposited(String(u.totalDeposited ?? 0));
    const computedTotal =
      (Number(u.availableBalance) || 0) +
      (Number(u.reservedBalance) || 0) +
      (Number(u.activeInvestmentValue) || 0);
    setEditTotalAccountBalance(String(u.totalAccountBalance ?? computedTotal));
    setEditBalanceNote('');
    setFeedback({ type: '', text: '' });
  }

  async function updateUser(targetUid, updates) {
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await platformService.adminManageUser({ targetUid, ...updates });
      setFeedback({ type: 'success', text: 'User account status updated.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update user.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreditDeposit(e) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    setPageSuccess('');
    try {
      const targetUid = selected.uid || selected.id;
      const res = await platformService.adminCreditUserDeposit({
        targetUid,
        amount: Number(creditAmount),
        asset: creditAsset,
        note: creditNote || 'WhatsApp crypto deposit verified by admin',
      });
      const msg = `Deposit Successful: Credited ${formatCurrency(res.amount)} to ${selected.email}. Available balance updated immediately.`;
      setFeedback({
        type: 'success',
        text: msg,
      });
      setPageSuccess(msg);
      setCreditAmount('');
      setCreditNote('');
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to credit deposit.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBalances(e) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    setPageSuccess('');
    try {
      const targetUid = selected.uid || selected.id;
      const res = await platformService.adminUpdateUserBalances({
        targetUid,
        availableBalance: Number(editAvailableBalance),
        totalDeposited: Number(editTotalDeposited),
        totalAccountBalance: editTotalAccountBalance,
        note: editBalanceNote,
      });
      const msg = `Updated ${selected.email}: Available Balance set to ${formatCurrency(
        res.availableBalance
      )}, Total Account Balance set to ${formatCurrency(
        res.totalAccountBalance ?? res.availableBalance
      )}, and Total Approved Deposits set to ${formatCurrency(res.totalDeposited)}.`;
      setFeedback({ type: 'success', text: msg });
      setPageSuccess(msg);
      setEditBalanceNote('');
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update balances.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">User Management &amp; Deposit Crediting</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Credit verified WhatsApp crypto deposits directly to a user&apos;s balance and manage accounts.
        </p>
      </div>

      {pageSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{pageSuccess}</span>
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or UID..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
        />
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Available</th>
                <th className="px-6 py-3">Approved Deposits</th>
                <th className="px-6 py-3">Active Inv.</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.map((u) => (
                <tr key={u.uid} className="hover:bg-neutral-50/70">
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-[#111111]">{u.fullName}</p>
                    <p className="font-mono text-xs text-neutral-500">{u.email}</p>
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs uppercase">{u.role}</td>
                  <td className="px-6 py-3.5 tabular-nums font-semibold text-[#111111]">
                    {formatCurrency(u.availableBalance || 0)}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums font-medium text-[#111111]">
                    {formatCurrency(u.totalDeposited || 0)}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums">
                    {formatCurrency(u.activeInvestmentValue || 0)}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={u.accountStatus || 'active'} />
                  </td>
                  <td className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => openUserModal(u)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E82127] hover:underline cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      Credit / Manage
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-neutral-500">
                    No matching users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.fullName || 'User Profile'}>
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <div>
                <span className="text-neutral-500 block">Email / UID</span>
                <span className="font-mono font-semibold break-all">{selected.email}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">Country</span>
                <span className="font-semibold">{selected.country || '—'}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">Available Balance</span>
                <span className="font-bold text-sm text-[#111111]">
                  {formatCurrency(selected.availableBalance || 0)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block">Total Account Balance</span>
                <span className="font-bold text-sm text-[#111111]">
                  {formatCurrency(
                    selected.totalAccountBalance ??
                      (selected.availableBalance || 0) +
                        (selected.reservedBalance || 0) +
                        (selected.activeInvestmentValue || 0)
                  )}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block">Total Approved Deposits</span>
                <span className="font-bold text-sm text-[#111111]">
                  {formatCurrency(selected.totalDeposited || 0)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block">Reserved / Invested</span>
                <span className="font-bold">
                  {formatCurrency(selected.reservedBalance || 0)} /{' '}
                  {formatCurrency(selected.activeInvestmentValue || 0)}
                </span>
              </div>
            </div>

            {feedback.text && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Direct WhatsApp Deposit Credit Form */}
            <form
              onSubmit={handleCreditDeposit}
              className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-3"
            >
              <p className="font-bold text-sm text-[#111111]">
                Credit Verified Deposit to User Dashboard
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Deposit Amount (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    placeholder="1000.00"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Crypto Asset Received
                  </label>
                  <select
                    value={creditAsset}
                    onChange={(e) => setCreditAsset(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  >
                    <option value="USDT">USDT</option>
                    <option value="BTC">BTC</option>
                    <option value="OTHER">Other Crypto</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Verification Note / Tx Reference
                </label>
                <input
                  type="text"
                  value={creditNote}
                  onChange={(e) => setCreditNote(e.target.value)}
                  placeholder="e.g., WhatsApp BTC transfer verified"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#E82127] text-white font-semibold hover:bg-[#c81b20] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Crediting...' : 'Credit User Balance Now'}
              </button>
            </form>

            {/* Direct Balance, Total Account Balance & Total Approved Deposits Editor */}
            <form
              onSubmit={handleSaveBalances}
              className="p-4 rounded-xl border border-neutral-200 bg-white space-y-3"
            >
              <p className="font-bold text-sm text-[#111111]">
                Edit Available Balance, Total Account Balance &amp; Total Approved Deposits
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Available Balance (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editAvailableBalance}
                    onChange={(e) => setEditAvailableBalance(e.target.value)}
                    placeholder="0.00"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Total Account Balance (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editTotalAccountBalance}
                    onChange={(e) => setEditTotalAccountBalance(e.target.value)}
                    placeholder="0.00"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Total Approved Deposits (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editTotalDeposited}
                    onChange={(e) => setEditTotalDeposited(e.target.value)}
                    placeholder="0.00"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Adjustment Note (Optional)
                </label>
                <input
                  type="text"
                  value={editBalanceNote}
                  onChange={(e) => setEditBalanceNote(e.target.value)}
                  placeholder="e.g., Balance reconciliation"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#111111] text-white font-semibold hover:bg-[#E82127] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Saving...' : 'Save Balance & Deposit Totals'}
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => updateUser(selected.uid, { verificationStatus: 'verified' })}
                className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
              >
                Mark Verified
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  updateUser(selected.uid, {
                    accountStatus: selected.accountStatus === 'suspended' ? 'active' : 'suspended',
                  })
                }
                className="px-3 py-2 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer"
              >
                {selected.accountStatus === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}
              </button>
            </div>

            <div>
              <p className="font-semibold text-[#111111] mb-2">Recent Account Activity</p>
              <div className="max-h-40 overflow-y-auto divide-y divide-neutral-100 border border-neutral-200 rounded-xl">
                {(data.transactions || [])
                  .filter((t) => t.userId === selected.uid)
                  .slice(0, 8)
                  .map((t) => (
                    <div key={t.transactionId} className="p-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-medium capitalize">{t.transactionType.replace(/_/g, ' ')}</p>
                        <p className="text-neutral-500">{formatDateTime(t.createdAt)}</p>
                      </div>
                      <span className="font-bold">{formatCurrency(t.amount)}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
