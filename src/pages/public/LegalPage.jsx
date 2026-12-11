import { useParams, Link } from 'react-router-dom';
import { BRAND } from '../../config/constants';

const DOCS = {
  terms: {
    title: 'Terms and Conditions',
    sections: [
      {
        heading: '1. Platform Scope & Compliance Gate',
        body: `${BRAND.name} provides an investment management interface with role-based controls and auditable ledger tracking. Live real-money brokerage execution, custody, and automated payouts remain disabled until all required regulatory authorizations and custody integrations are in place.`,
      },
      {
        heading: '2. Indirect Exposure & Non-Affiliation',
        body: `${BRAND.disclaimerShort} Allocations displayed on this platform represent indirect structured tracking and do not confer direct ownership of Tesla, Inc. equity unless backed by a licensed brokerage custodian.`,
      },
      {
        heading: '3. Manual Verification & Settlement Controls',
        body: 'All deposits and withdrawals are subject to manual administrator review, anti-duplication validation, and server-side balance checks. Submitting a screenshot or transaction hash does not guarantee credit.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: '1. Data Collected',
        body: 'We collect registration details (full name, email, phone, country), transaction records, and optional deposit receipt uploads strictly for platform operation, compliance review, and audit logging.',
      },
      {
        heading: '2. Credential & Access Security',
        body: 'Passwords are never stored in plain-text Firestore documents. Role-based access rules enforce strict separation between investor accounts and administrator consoles.',
      },
    ],
  },
  risk: {
    title: 'Risk Disclosure',
    sections: [
      {
        heading: '1. Market Volatility Risk',
        body: 'Equities such as NASDAQ:TSLA exhibit substantial price volatility. Market-linked instruments can lose value rapidly and past performance is not indicative of future results.',
      },
      {
        heading: '2. No Guaranteed Returns',
        body: 'No return is automatically guaranteed based on Tesla stock movements. Contractual fixed terms, where offered in a licensed environment, require separate legal documentation.',
      },
      {
        heading: '3. Digital Asset & Operational Risk',
        body: 'Cryptocurrency transfers carry irreversible network risk, fee fluctuations, and address verification risk. Always verify administrator-configured destination wallet addresses and network standards before initiating a transfer.',
      },
    ],
  },
};

export default function LegalPage() {
  const { docType } = useParams();
  const doc = DOCS[docType] || DOCS.terms;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-3xl border border-neutral-200 p-8 sm:p-10 space-y-6">
        <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-4">
          <Link to="/legal/terms" className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200">
            Terms &amp; Conditions
          </Link>
          <Link to="/legal/privacy" className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200">
            Privacy Policy
          </Link>
          <Link to="/legal/risk" className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200">
            Risk Disclosure
          </Link>
        </div>
        <h1 className="text-3xl font-bold text-[#111111]">{doc.title}</h1>
        <div className="space-y-6">
          {doc.sections.map((s) => (
            <div key={s.heading} className="space-y-2">
              <h2 className="text-lg font-semibold text-[#111111]">{s.heading}</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
