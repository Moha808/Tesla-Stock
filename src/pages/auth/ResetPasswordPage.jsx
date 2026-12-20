import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { platformService } from '../../services/platformService';
import { validatePassword } from '../../services/validation';
import PasswordInput from '../../components/common/PasswordInput';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode') || '';
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!oobCode) {
      setStatus({ type: 'error', text: 'Invalid or missing password reset code.' });
      setChecking(false);
      return;
    }
    platformService
      .verifyResetCode(oobCode)
      .then((email) => {
        setVerifiedEmail(email);
      })
      .catch((err) => {
        setStatus({
          type: 'error',
          text: err?.message || 'This password reset link is invalid or has expired.',
        });
      })
      .finally(() => setChecking(false));
  }, [oobCode]);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });

    const check = validatePassword(password);
    if (!check.valid) return setStatus({ type: 'error', text: check.errors.join(' ') });
    if (password !== confirmPassword) {
      return setStatus({ type: 'error', text: 'Passwords do not match.' });
    }

    setSubmitting(true);
    try {
      await platformService.confirmPasswordResetCode(oobCode, password);
      setCompleted(true);
      setStatus({
        type: 'success',
        text: 'Your password has been updated. You can now sign in with your new password.',
      });
    } catch (err) {
      setStatus({ type: 'error', text: err?.message || 'Unable to update password.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-200 p-8 shadow-xs space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Set New Password</h1>
          {verifiedEmail && (
            <p className="text-xs text-neutral-600 mt-1">
              Account: <span className="font-mono font-semibold">{verifiedEmail}</span>
            </p>
          )}
        </div>

        {checking ? (
          <p className="text-sm text-neutral-600">Validating reset link...</p>
        ) : (
          <>
            {status.text && (
              <div
                className={`p-3.5 rounded-xl border text-sm flex items-start gap-2 ${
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

            {verifiedEmail && !completed && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    New Password
                  </label>
                  <PasswordInput
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-5 py-3 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors cursor-pointer"
                >
                  {submitting ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
              <Link to="/login" className="font-semibold text-[#111111] hover:text-[#E82127]">
                Investor Sign In
              </Link>
              <span className="text-neutral-300">•</span>
              <Link to="/admin/login" className="font-semibold text-[#111111] hover:text-[#E82127]">
                Admin Sign In
              </Link>
              {!completed && (
                <>
                  <span className="text-neutral-300">•</span>
                  <Link to="/forgot-password" className="font-semibold text-[#E82127] hover:underline">
                    Request New Link
                  </Link>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
