import { useEffect, useState } from 'react';
import { Mail, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { platformService } from '../../services/platformService';

export default function ContactPage() {
  const [config, setConfig] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribePublicConfig(setConfig);
    return () => unsub();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setStatus({ type: '', text: '' });
    try {
      const res = await platformService.submitSupportTicket(form);
      setStatus({
        type: 'success',
        text: `Support request submitted (Ticket ID: ${res.ticketId}). Our team will review it promptly.`,
      });
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Failed to submit support request.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">Support Desk</p>
          <h1 className="text-3xl font-bold text-[#111111] mt-1">Contact &amp; Compliance Support</h1>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Submit account verification inquiries, deposit review questions, or technical support tickets.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#E82127] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#111111]">Configured Support Email</p>
              <p className="font-mono text-xs text-neutral-600 mt-0.5">
                {config?.supportEmail || 'support@voltedgecapital.com'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#E82127] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#111111]">Operating Hours</p>
              <p className="text-xs text-neutral-600 mt-0.5">
                {config?.supportHours || 'Mon–Fri, 08:00–18:00 UTC'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8 shadow-xs">
        <h2 className="text-xl font-bold text-[#111111] mb-4">Submit a Support Request</h2>
        {status.text && (
          <div
            className={`mb-4 p-3.5 rounded-xl border text-sm flex items-start gap-2 ${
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
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
                placeholder="Jane Doe"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
                placeholder="jane@example.com"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Subject</label>
            <input
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
              placeholder="Deposit verification or account question"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Message</label>
            <textarea
              rows={5}
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#111111]"
              placeholder="Describe your request clearly..."
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Submit Support Ticket'}
          </button>
        </form>
      </div>
    </div>
  );
}
