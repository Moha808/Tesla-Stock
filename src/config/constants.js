export const BRAND = {
  name: 'VoltEdge Capital',
  shortName: 'VoltEdge',
  tagline: 'Real-Time Tesla (TSLA) Market Intelligence & Structured Portfolio Platform',
  disclaimerShort:
    'Independent investment platform. Not affiliated with, endorsed by, or sponsored by Tesla, Inc.',
};

export const LIVE_OPERATIONS_ENABLED =
  import.meta.env.VITE_LIVE_OPERATIONS_ENABLED === 'true';

export const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  under_review: 'bg-blue-50 text-blue-800 border-blue-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  matured: 'bg-slate-100 text-slate-800 border-slate-300',
  cancelled: 'bg-red-50 text-red-800 border-red-200',
  closed: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  suspended: 'bg-red-50 text-red-800 border-red-200',
  inactive: 'bg-neutral-100 text-neutral-600 border-neutral-300',
  open: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export const STATUS_LABELS = {
  pending: 'Pending',
  under_review: 'Under Review',
  approved: 'Approved',
  processing: 'Processing',
  completed: 'Completed',
  rejected: 'Rejected',
  active: 'Active',
  matured: 'Matured',
  cancelled: 'Cancelled',
  closed: 'Closed',
  suspended: 'Suspended',
  inactive: 'Inactive',
  open: 'Open',
  resolved: 'Resolved',
};

export const COUNTRIES = [
  'United States',
  'United Kingdom',
  'Canada',
  'Germany',
  'France',
  'Switzerland',
  'Singapore',
  'Australia',
  'Netherlands',
  'United Arab Emirates',
  'Japan',
  'Other',
];
