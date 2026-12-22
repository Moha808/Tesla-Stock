import { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { platformService } from '../../services/platformService';
import { parseStatementFile } from '../../services/statementParser';
import Modal from '../../components/common/Modal';

const EMPTY_FORM = {
  recordId: null,
  transactionDate: new Date().toISOString().slice(0, 10),
  amount: '',
  currency: 'USDT',
  description: '',
};

export default function AdminManualTransactions() {
  const [data, setData] = useState({ users: [], manualTransactions: [] });
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [parsedRows, setParsedRows] = useState([]);
  const [parsedSource, setParsedSource] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard((res) => {
      setData(res);
    });
    return () => unsub();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.users || [];
    if (!q) return list;
    return list.filter(
      (u) =>
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.uid?.toLowerCase().includes(q)
    );
  }, [data.users, search]);

  const userRecords = useMemo(() => {
    if (!selectedUser) return [];
    const uid = selectedUser.uid || selectedUser.id;
    return (data.manualTransactions || []).filter((r) => r.userId === uid);
  }, [data.manualTransactions, selectedUser]);

  function openUserHistory(user, mode = 'add') {
    setSelectedUser(user);
    setForm(EMPTY_FORM);
    setParsedRows([]);
    setParsedSource(null);
    setFeedback(
      mode === 'edit'
        ? { type: '', text: '' }
        : { type: '', text: '' }
    );
  }

  function startEditRow(row) {
    setForm({
      recordId: row.recordId || row.id,
      transactionDate: String(row.transactionDate || '').slice(0, 10),
      amount: String(row.amount ?? ''),
      currency: row.currency === 'BTC' ? 'BTC' : 'USDT',
      description: row.description || '',
    });
    setFeedback({ type: '', text: '' });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!selectedUser) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const targetUid = selectedUser.uid || selectedUser.id;
      await platformService.adminSaveManualTransaction({
        recordId: form.recordId,
        targetUid,
        targetEmail: selectedUser.email || '',
        transactionDate: form.transactionDate,
        amount: Number(form.amount),
        currency: form.currency,
        description: form.description,
        source: 'admin_manual',
      });
      setFeedback({
        type: 'success',
        text: form.recordId
          ? 'Manual transaction record updated and synced to the user dashboard.'
          : 'Manual transaction added and synced to the user dashboard.',
      });
      setForm(EMPTY_FORM);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to save transaction.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(row) {
    if (!selectedUser) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await platformService.adminDeleteManualTransaction(
        row.recordId || row.id,
        selectedUser.uid || selectedUser.id
      );
      if (form.recordId === (row.recordId || row.id)) {
        setForm(EMPTY_FORM);
      }
      setFeedback({ type: 'success', text: 'Manual transaction record deleted.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to delete record.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback({ type: '', text: '' });
    const res = await parseStatementFile(file);
    if (res.error && (!res.records || res.records.length === 0)) {
      setFeedback({ type: 'error', text: res.error });
      return;
    }
    setParsedRows(res.records || []);
    setParsedSource(res.source || 'csv_upload');
    setFeedback({
      type: 'success',
      text: `Parsed ${res.records.length} row(s) from ${file.name}${
        res.skipped ? ` (${res.skipped} skipped)` : ''
      }. Review below and click Save Imported Rows.`,
    });
  }

  function updateParsedRow(idx, field, value) {
    setParsedRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  }

  async function handleSaveImportedRows() {
    if (!selectedUser || parsedRows.length === 0) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await platformService.uploadManualTransactionsBatch({
        records: parsedRows,
        source: parsedSource || 'csv_upload',
        targetUid: selectedUser.uid || selectedUser.id,
        targetEmail: selectedUser.email || '',
      });
      setParsedRows([]);
      setParsedSource(null);
      setFeedback({
        type: 'success',
        text: `Imported ${res.count} manual transaction record(s) for ${selectedUser.email}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to import rows.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Manual Transaction History</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Manually add, edit, or import BTC &amp; USDT transaction history per user. Records sync
          directly to each user&apos;s Manual History section without altering the automatic ledger.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name, email, or UID..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
        />
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Manual Records</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredUsers.map((u) => {
                const uid = u.uid || u.id;
                const count = (data.manualTransactions || []).filter((r) => r.userId === uid).length;
                return (
                  <tr key={uid} className="hover:bg-neutral-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#111111]">{u.fullName || 'Investor'}</p>
                      <p className="font-mono text-xs text-neutral-500">{u.email}</p>
                    </td>
                    <td className="px-6 py-3.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 border border-neutral-200 font-semibold text-[#111111]">
                        <FileText className="w-3.5 h-3.5 text-[#E82127]" />
                        {count} {count === 1 ? 'record' : 'records'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openUserHistory(u, 'add')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127] transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Transaction History
                        </button>
                        <button
                          type="button"
                          onClick={() => openUserHistory(u, 'edit')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-[#111111] text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit Transaction History
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-10 text-center text-xs text-neutral-500">
                    No matching users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={`Manual History — ${selectedUser?.fullName || selectedUser?.email || ''}`}
        maxWidth="max-w-3xl"
      >
        {selectedUser && (
          <div className="space-y-5 text-xs">
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[#111111]">{selectedUser.email}</span>
              <span className="text-neutral-500">
                {userRecords.length} manual {userRecords.length === 1 ? 'entry' : 'entries'}
              </span>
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

            {/* Add / Edit Single Transaction Form */}
            <form
              onSubmit={handleSave}
              className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-sm text-[#111111]">
                  {form.recordId ? 'Edit Transaction Record' : 'Add Transaction Record'}
                </p>
                {form.recordId && (
                  <button
                    type="button"
                    onClick={() => setForm(EMPTY_FORM)}
                    className="text-xs font-semibold text-neutral-500 hover:underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Date of Transaction *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.transactionDate}
                    onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Amount *</label>
                  <input
                    type="number"
                    step="any"
                    min="0.00000001"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.50 or 1000"
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Currency *</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                  >
                    <option value="USDT">USDT</option>
                    <option value="BTC">BTC</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Description / Reference (Optional)
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="e.g., Wire / wallet settlement note"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-neutral-300 bg-white text-neutral-700 font-semibold hover:bg-neutral-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#E82127]" />
                  <span>Import CSV / PDF</span>
                  <input
                    type="file"
                    accept=".csv,.pdf,text/csv,application/pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-[#E82127] text-white font-semibold hover:bg-[#c81b20] disabled:opacity-50 cursor-pointer"
                >
                  {busy
                    ? 'Saving...'
                    : form.recordId
                      ? 'Update Transaction'
                      : 'Save Transaction'}
                </button>
              </div>
            </form>

            {/* Parsed CSV/PDF Import Preview */}
            {parsedRows.length > 0 && (
              <div className="p-4 rounded-xl border border-neutral-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#111111]">
                    Review Imported Rows ({parsedRows.length})
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveImportedRows}
                    disabled={busy}
                    className="px-3.5 py-1.5 rounded-lg bg-[#111111] text-white font-semibold hover:bg-[#E82127] cursor-pointer"
                  >
                    Save Imported Rows
                  </button>
                </div>
                <div className="overflow-x-auto max-h-48">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-neutral-50 uppercase text-neutral-500">
                      <tr>
                        <th className="px-2 py-2">Date</th>
                        <th className="px-2 py-2">Amount</th>
                        <th className="px-2 py-2">Currency</th>
                        <th className="px-2 py-2">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {parsedRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="p-1.5">
                            <input
                              type="date"
                              value={row.transactionDate}
                              onChange={(e) =>
                                updateParsedRow(idx, 'transactionDate', e.target.value)
                              }
                              className="p-1.5 rounded-lg border border-neutral-300 bg-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="any"
                              value={row.amount}
                              onChange={(e) => updateParsedRow(idx, 'amount', e.target.value)}
                              className="w-28 p-1.5 rounded-lg border border-neutral-300 bg-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={row.currency}
                              onChange={(e) => updateParsedRow(idx, 'currency', e.target.value)}
                              className="p-1.5 rounded-lg border border-neutral-300 bg-white"
                            >
                              <option value="USDT">USDT</option>
                              <option value="BTC">BTC</option>
                            </select>
                          </td>
                          <td className="p-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setParsedRows((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-red-600 font-semibold hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Existing Manual Transaction Records */}
            <div className="border border-neutral-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-neutral-50 border-b border-neutral-200 font-bold text-[#111111]">
                Saved Manual Transaction History
              </div>
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-neutral-50 text-neutral-500 uppercase">
                    <tr>
                      <th className="px-4 py-2">Date</th>
                      <th className="px-4 py-2">Amount</th>
                      <th className="px-4 py-2">Currency</th>
                      <th className="px-4 py-2">Source</th>
                      <th className="px-4 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {userRecords.map((row) => (
                      <tr key={row.recordId || row.id}>
                        <td className="px-4 py-2.5 whitespace-nowrap">{row.transactionDate}</td>
                        <td className="px-4 py-2.5 font-bold tabular-nums">{row.amount}</td>
                        <td className="px-4 py-2.5 font-semibold">{row.currency}</td>
                        <td className="px-4 py-2.5 text-neutral-500 capitalize">
                          {String(row.source || 'admin_manual').replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-2.5 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => startEditRow(row)}
                            className="inline-flex items-center gap-1 font-semibold text-[#111111] hover:text-[#E82127] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(row)}
                            className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {userRecords.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-neutral-500">
                          No manual transactions recorded for this user yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
