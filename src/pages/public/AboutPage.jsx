import { ShieldAlert, Compass, Scale, Cpu, Building2 } from 'lucide-react';
import { BRAND } from '../../config/constants';

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="bg-white rounded-3xl border border-neutral-200 p-8 sm:p-10 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">About {BRAND.name}</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#111111]">
          Transparent Architecture for Tesla-Linked Portfolio Management
        </h1>
        <p className="text-base text-neutral-600 leading-relaxed">
          We have been working towards implementing innovative solutions to address financial
          instability around the world. Our primary focus is financial empowerment through
          investments in Tesla, SpaceX, cryptocurrency, and the global manufacturing of electric
          vehicles.
        </p>
        <p className="text-base text-neutral-600 leading-relaxed">
          In addition to this, we operate as a real estate management and investment company,
          specialising in real estate opportunities and property management.
        </p>
        <p className="text-base text-neutral-600 leading-relaxed">
          Our operations extend beyond engineering and the global manufacturing of electric vehicles,
          battery products, and solar energy solutions. We have also developed a digital investment
          platform designed to create income opportunities through renewable energy resources,
          cryptocurrency investments, and the purchase of company stocks.
        </p>
        <p className="text-base text-neutral-600 leading-relaxed">
          Through these various investment opportunities, our goal is to promote financial
          stability, encourage economic growth, and provide individuals with access to alternative
          investment opportunities across different sectors.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
          <Compass className="w-6 h-6 text-[#E82127]" />
          <h2 className="text-xl font-bold text-[#111111]">Mission &amp; Vision</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Our mission is to replace opaque retail investment interfaces with verifiable ledger
            accounting, honest market telemetry, and rigorous pre-deployment compliance gates.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
          <Cpu className="w-6 h-6 text-[#E82127]" />
          <h2 className="text-xl font-bold text-[#111111]">Business Model &amp; Methodology</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Investment sleeves are configured by administrators with explicit minimum/maximum bounds,
            duration terms, and transparent return methodologies—either benchmark-indexed performance
            or separately documented contractual terms.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
          <Building2 className="w-6 h-6 text-[#E82127]" />
          <h2 className="text-xl font-bold text-[#111111]">Multi-Sector Diversification</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Coverage spans EV &amp; clean-energy benchmarks, digital asset funding rails, renewable
            energy infrastructure, and curated real estate management initiatives.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-8 space-y-4">
        <div className="flex items-center gap-2 text-[#111111]">
          <Scale className="w-5 h-5 text-[#E82127]" />
          <h2 className="text-xl font-bold">Regulatory &amp; Licensing Disclosure</h2>
        </div>
        <p className="text-sm text-neutral-600 leading-relaxed">
          {BRAND.name} operates with strict regulatory transparency and does not publish unverified
          corporate registration numbers, brokerage licenses, or office addresses until formal
          entity filings are active.
        </p>
        <p className="text-sm text-neutral-600 leading-relaxed">
          Live real-money investment settlement, third-party custody, and licensed brokerage routing are
          gated behind administrative configuration and regulatory authorization.
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3">
        <ShieldAlert className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm text-amber-900">
          <p className="font-bold">Important Risk &amp; Non-Affiliation Notice</p>
          <p className="leading-relaxed">
            {BRAND.disclaimerShort} Indirect market-linked products involve substantial risk, including
            loss of principal. Historical TSLA price performance is not indicative of future results.
          </p>
        </div>
      </div>
    </div>
  );
}
