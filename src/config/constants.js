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

const FALLBACK_COUNTRIES = [
  'Argentina',
  'Australia',
  'Austria',
  'Belgium',
  'Brazil',
  'Canada',
  'Chile',
  'China',
  'Colombia',
  'Denmark',
  'Egypt',
  'Finland',
  'France',
  'Germany',
  'Ghana',
  'Greece',
  'India',
  'Indonesia',
  'Ireland',
  'Israel',
  'Italy',
  'Japan',
  'Kenya',
  'Malaysia',
  'Mexico',
  'Morocco',
  'Netherlands',
  'New Zealand',
  'Nigeria',
  'Norway',
  'Pakistan',
  'Philippines',
  'Poland',
  'Portugal',
  'Qatar',
  'Saudi Arabia',
  'Singapore',
  'South Africa',
  'South Korea',
  'Spain',
  'Sweden',
  'Switzerland',
  'Thailand',
  'Turkey',
  'Ukraine',
  'United Arab Emirates',
  'United Kingdom',
  'United States',
  'Vietnam',
];

const ISO_ALPHA2_CODES = [
  'AF','AL','DZ','AD','AO','AG','AR','AM','AU','AT','AZ','BS','BH','BD','BB','BY','BE','BZ','BJ','BT',
  'BO','BA','BW','BR','BN','BG','BF','BI','CV','KH','CM','CA','CF','TD','CL','CN','CO','KM','CG','CD',
  'CR','CI','HR','CU','CY','CZ','DK','DJ','DM','DO','EC','EG','SV','GQ','ER','EE','SZ','ET','FJ','FI',
  'FR','GA','GM','GE','DE','GH','GR','GD','GT','GN','GW','GY','HT','HN','HU','IS','IN','ID','IR','IQ',
  'IE','IL','IT','JM','JP','JO','KZ','KE','KI','KP','KR','KW','KG','LA','LV','LB','LS','LR','LY','LI',
  'LT','LU','MG','MW','MY','MV','ML','MT','MH','MR','MU','MX','FM','MD','MC','MN','ME','MA','MZ','MM',
  'NA','NR','NP','NL','NZ','NI','NE','NG','MK','NO','OM','PK','PW','PS','PA','PG','PY','PE','PH','PL',
  'PT','QA','RO','RU','RW','KN','LC','VC','WS','SM','ST','SA','SN','RS','SC','SL','SG','SK','SI','SB',
  'SO','ZA','SS','ES','LK','SD','SR','SE','CH','SY','TW','TJ','TZ','TH','TL','TG','TO','TT','TN','TR',
  'TM','TV','UG','UA','AE','GB','US','UY','UZ','VU','VA','VE','VN','YE','ZM','ZW',
];

function buildGlobalCountryList() {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const display = new Intl.DisplayNames(['en'], { type: 'region' });
      const names = Array.from(
        new Set(
          ISO_ALPHA2_CODES.map((code) => display.of(code)).filter(
            (name) => name && !/^[A-Z]{2}$/.test(name)
          )
        )
      ).sort((a, b) => a.localeCompare(b));
      if (names.length > 50) return [...names, 'Other'];
    }
  } catch {
    // Fallback below
  }
  return [...FALLBACK_COUNTRIES, 'Other'];
}

export const COUNTRIES = buildGlobalCountryList();
