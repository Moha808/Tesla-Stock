import { useState } from 'react';
import { ShieldCheck, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { platformService } from '../../services/platformService';
import { validatePassword } from '../../services/validation';
import PasswordInput from '../../components/common/PasswordInput';

export default function SecurityPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState({ type: '', text: '' });
  const [sendingReset, setSendingReset] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);

  async function handleReset() {
    if (!user?.email) return;
    setSendingReset(true);
    setStatus({ type: '', text: '' });
    try {
      await platformService.requestPasswordReset(user.email);
      setStatus({
        type: 'success',
        text: `Password reset instructions dispatched to ${user.email}. Check your inbox and spam folder.`,
      });
    } catch (err) {
      setStatus({ type: 'error', text: err?.message || 'Unable to send password reset email.' });
    } finally {
      setSendingReset(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    const check = validatePassword(newPassword);
    if (!check.valid) return setStatus({ type: 'error', text: check.errors.join(' ') });
    if (newPassword !== confirmPassword) {
      return setStatus({ type: 'error', text: 'New passwords do not match.' });
    }

    setUpdatingPw(true);
    try {
      await platformService.changeOwnPassword({ currentPassword, newPassword });
      setStatus({ type: 'success', text: 'Your password has been updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setStatus({ type: 'error', text: err?.message || 'Failed to update password.' });
    } finally {
      setUpdatingPw(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Security &amp; Access</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Update your password, request a reset email, and review account role boundaries.
        </p>
      </div>

      {status.text && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
            status.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <form
        onSubmit={handleChangePassword}
        className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4"
      >
        <h2 className="text-sm font-bold text-[#111111]">Change Password</h2>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Current Password
          </label>
          <PasswordInput
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">New Password</label>
            <PasswordInput
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 6 characters"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Confirm New Password
            </label>
            <PasswordInput
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              autoComplete="new-password"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={updatingPw}
          className="px-4 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127] transition-colors disabled:opacity-50 cursor-pointer"
        >
          {updatingPw ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-neutral-200 divide-y divide-neutral-100">
        <div className="p-6 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[#E82127] mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#111111]">Email Password Reset</h2>
              <p className="text-xs text-neutral-600 mt-0.5">
                Send a Firebase password reset email to {user?.email}.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sendingReset}
            onClick={handleReset}
            className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-[#111111] hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
          >
            {sendingReset ? 'Sending...' : 'Send Reset Link'}
          </button>
        </div>

        <div className="p-6 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[#111111]">Role &amp; Permission Boundary</h2>
            <p className="text-xs text-neutral-600 mt-0.5">
              Current role: <span className="font-mono font-semibold">{user?.role}</span>. Role changes
              and financial approvals are protected by Firestore security rules.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
