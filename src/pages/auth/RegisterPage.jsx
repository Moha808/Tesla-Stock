import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { COUNTRIES } from '../../config/constants';
import { isValidEmail, validatePassword } from '../../services/validation';
import PasswordInput from '../../components/common/PasswordInput';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    country: 'United States',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.fullName.trim()) return setError('Full name is required.');
    if (!isValidEmail(form.email)) return setError('Please enter a valid email address.');
    const pwCheck = validatePassword(form.password);
    if (!pwCheck.valid) return setError(pwCheck.errors.join(' '));
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');
    if (!form.acceptedTerms) return setError('You must agree to the Terms & Conditions and Risk Disclosure.');

    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-neutral-200 p-8 shadow-xs space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">Investor Onboarding</p>
          <h1 className="text-2xl font-bold text-[#111111] mt-1">Create an account</h1>
          <p className="text-sm text-neutral-600 mt-1">
            Register an individual account to access your investment dashboard immediately.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
              placeholder="Alex Mercer"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
                placeholder="alex@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
                placeholder="+1 555 010 2030"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Country of Residence</label>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#111111]"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Password</label>
              <PasswordInput
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 6 characters"
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Confirm Password</label>
              <PasswordInput
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Repeat password"
                autoComplete="new-password"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-neutral-600 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.acceptedTerms}
              onChange={(e) => setForm({ ...form, acceptedTerms: e.target.checked })}
              className="mt-0.5 rounded border-neutral-300 accent-[#E82127]"
            />
            <span>
              I agree to the{' '}
              <Link to="/legal/terms" className="text-[#111111] underline">
                Terms &amp; Conditions
              </Link>
              ,{' '}
              <Link to="/legal/privacy" className="text-[#111111] underline">
                Privacy Policy
              </Link>
              , and{' '}
              <Link to="/legal/risk" className="text-[#111111] underline">
                Risk Disclosure
              </Link>
              , and acknowledge that live investments require regulatory approval.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#E82127] text-white text-sm font-semibold hover:bg-[#c81b20] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-sm text-neutral-600">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#111111] hover:text-[#E82127]">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
