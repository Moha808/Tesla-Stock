import { STATUS_LABELS, STATUS_STYLES } from '../../config/constants';

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || '').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-neutral-100 text-neutral-700 border-neutral-200';
  const label = STATUS_LABELS[key] || status || 'Unknown';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      {label}
    </span>
  );
}
