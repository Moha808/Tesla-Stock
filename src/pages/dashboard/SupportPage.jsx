import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { platformService } from '../../services/platformService';
import { formatDateTime } from '../../services/validation';
import StatusBadge from '../../components/common/StatusBadge';

export default function SupportPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeUserDashboard((dash) => {
      setTickets(dash.supportTickets || []);
    });
    return () => unsub();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setStatus({ type: '', text: '' });
    try {
      const t = await platformService.submitSupportTicket({
        name: user?.fullName,
        email: user?.email,
        subject,
        message,
      });
      setStatus({ type: 'success', text: `Ticket ${t.ticketId} submitted.` });
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Unable to submit ticket.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Support Desk</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Submit compliance, deposit verification, or technical inquiries.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl bg-white rounded-2xl border border-neutral-200 p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-[#111111]">Open Support Ticket</h2>
        {status.text && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              status.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{status.text}</span>
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
            placeholder="Inquiry subject"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">Message</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
            placeholder="Provide transaction or investment IDs if applicable..."
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors cursor-pointer"
        >
          {submitting ? 'Submitting...' : 'Submit Ticket'}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-[#111111]">Your Tickets</h2>
        </div>
        <div className="divide-y divide-neutral-100">
          {tickets.map((t) => (
            <div key={t.ticketId} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm text-[#111111]">{t.subject}</p>
                <p className="text-xs text-neutral-600 mt-1">{t.message}</p>
                <p className="text-[11px] font-mono text-neutral-400 mt-1">
                  {t.ticketId} • {formatDateTime(t.createdAt)}
                </p>
              </div>
              <StatusBadge status={t.status} />
            </div>
          ))}
          {tickets.length === 0 && (
            <div className="p-8 text-center text-xs text-neutral-500">No support tickets yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
