import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { platformService } from '../../services/platformService';

export default function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const returnTo = location.state?.returnTo || '/login';
  const [status, setStatus] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setStatus({ type: '', text: '' });
    try {
      await platformService.requestPasswordReset(email);
      setStatus({
        type: 'success',
        text: 'If an account matches this email, a password reset link has been sent. Please check your inbox and spam folder.',
      });
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Failed to send password reset email.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-200 p-8 shadow-xs space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Reset Password</h1>
          <p className="text-sm text-neutral-600 mt-1">
            Enter your registered email address to receive password recovery instructions.
          </p>
        </div>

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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
              placeholder="name@example.com"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full px-5 py-3 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Sending...' : 'Send Reset Instructions'}
          </button>
        </form>

        <div className="text-center">
          <Link to={returnTo} className="text-sm font-medium text-neutral-600 hover:text-[#111111]">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
