import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  LogIn,
  Lock,
  FileCheck2,
  BarChart3,
  ChevronDown,
  Layers,
  TrendingUp,
  QrCode,
  Globe,
} from 'lucide-react';
import TeslaMarketWidget from '../../components/common/TeslaMarketWidget';
import StatusBadge from '../../components/common/StatusBadge';
import { platformService } from '../../services/platformService';
import { STARTER_INVESTMENT_PRODUCTS } from '../../config/catalogDefaults';
import { getPlanParticipationRate } from '../../services/investmentValuation';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../services/validation';
import { BRAND } from '../../config/constants';

const STEPS = [
  {
    num: '01',
    title: 'Register Account',
    desc: 'Create an individual account and access your portfolio dashboard immediately.',
  },
  {
    num: '02',
    title: 'Contact Admin on WhatsApp',
    desc: 'Message the administrator via WhatsApp from your Deposit page to receive a crypto wallet address.',
  },
  {
    num: '03',
    title: 'Deposit & Balance Credit',
    desc: 'Send your crypto transfer; once verified, the administrator updates your dashboard balance in real time.',
  },
  {
    num: '04',
    title: 'Acquire Tesla-Linked Plans',
    desc: 'Review product terms, risk disclosures, and allocate available funds to listed TSLA plans.',
  },
  {
    num: '05',
    title: 'Monitor Live TSLA Telemetry',
    desc: 'Track real-time NASDAQ:TSLA market movements and verified portfolio performance records.',
  },
  {
    num: '06',
    title: 'Withdraw Funds',
    desc: 'Submit a withdrawal request; once approved by the administrator, payout is settled externally.',
  },
];

const FAQS = [
  {
    q: 'Does investing on this platform give me direct ownership of Tesla, Inc. shares?',
    a: 'No. VoltEdge Capital is an independent investment-management platform and is not affiliated with Tesla, Inc. Products represent indirect benchmark-linked or structured allocations rather than direct equity custody, unless a licensed brokerage integration is explicitly active and documented.',
  },
  {
    q: 'Are investment returns guaranteed?',
    a: 'No. Market-linked instruments carry downside risk including loss of principal. Any fixed-term contractual product requires separate legal documentation and regulatory approval before live activation.',
  },
  {
    q: 'Why must deposits be manually verified by an administrator?',
    a: 'To prevent fraud, screenshot spoofing, and duplicate transaction hashes, every deposit request undergoes independent verification of network, token standard, amount, destination address, and blockchain confirmations before ledger credit.',
  },
  {
    q: 'How is the live Tesla (TSLA) stock chart powered?',
    a: 'Market quotes and intraday/historical price series are streamed directly from verified NASDAQ:TSLA market feeds with automatic 15-second live updates. Unavailable feeds are reported transparently without placeholder data.',
  },
];

export default function HomePage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [products, setProducts] = useState(STARTER_INVESTMENT_PRODUCTS);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    const unsub = platformService.subscribeInvestmentProducts((list) => {
      if (Array.isArray(list) && list.length > 0) {
        const existingIds = new Set(list.map((p) => p.productId));
        const unseededExtras = STARTER_INVESTMENT_PRODUCTS.filter(
          (p) => !existingIds.has(p.productId)
        );
        setProducts([...list, ...unseededExtras]);
      } else {
        setProducts(STARTER_INVESTMENT_PRODUCTS);
      }
    });
    return () => unsub();
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-[#111111] text-white relative overflow-hidden border-b border-neutral-800">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(232,33,39,0.20),transparent_60%)] pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-20 sm:pt-24 sm:pb-28 relative text-center space-y-7">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-[#E82127] animate-pulse" />
            NASDAQ:TSLA Market Intelligence &amp; Structured Portfolios
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] max-w-4xl mx-auto">
            Disciplined exposure to Tesla-linked market dynamics.
          </h1>

          <p className="text-base sm:text-lg text-neutral-300 max-w-2xl mx-auto leading-relaxed">
            {BRAND.name} pairs real-time NASDAQ:TSLA market telemetry with structured benchmark
            plans and administrator-verified BTC &amp; USDT funding in a single minimalist platform.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
            {isAuthenticated ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#E82127] text-white font-semibold text-sm hover:bg-[#c81b20] transition-colors shadow-lg shadow-[#E82127]/25"
              >
                {isAdmin ? 'Open Admin Console' : 'Open Dashboard'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#E82127] text-white font-semibold text-sm hover:bg-[#c81b20] transition-colors shadow-lg shadow-[#E82127]/25"
                >
                  Create Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white text-[#111111] font-semibold text-sm hover:bg-neutral-200 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Login
                </Link>
              </>
            )}
            <Link
              to="/plans"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-sm hover:bg-white/15 transition-colors"
            >
              Explore Plans
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-8 max-w-3xl mx-auto text-left">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
              <TrendingUp className="w-5 h-5 text-[#E82127] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Live TSLA Telemetry</p>
                <p className="text-[11px] text-neutral-400 truncate">10-second quote refresh</p>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
              <QrCode className="w-5 h-5 text-[#E82127] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">BTC &amp; USDT QR Funding</p>
                <p className="text-[11px] text-neutral-400 truncate">Direct wallet &amp; TRC20 support</p>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
              <Globe className="w-5 h-5 text-[#E82127] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Worldwide Access</p>
                <p className="text-[11px] text-neutral-400 truncate">Global registration &amp; tracking</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Tesla Market Chart */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8 relative z-10 pb-8">
        <TeslaMarketWidget compact defaultRange="1d" />
      </section>

      {/* Investment Plans Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">
              Investment Products
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#111111] mt-1">
              Configured Allocation Sleeves
            </h2>
          </div>
          <Link
            to="/plans"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111111] hover:text-[#E82127]"
          >
            View all products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-neutral-200 p-8 text-center text-sm text-neutral-600">
            No active investment products have been published yet. Administrators can configure products in the Admin Console.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const rate = getPlanParticipationRate(product);
              return (
                <div
                  key={product.productId}
                  className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-mono text-neutral-500">{product.duration}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[11px] font-mono font-semibold text-[#111111]">
                          {rate.toFixed(2)}x TSLA
                        </span>
                        <StatusBadge status={product.status} />
                      </div>
                    </div>
                    <h3 className="text-lg font-bold text-[#111111]">{product.name}</h3>
                    <p className="mt-2 text-sm text-neutral-600 leading-relaxed line-clamp-3">
                      {product.description}
                    </p>
                    <div className="mt-4 pt-4 border-t border-neutral-100 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-neutral-500 block">Minimum</span>
                        <span className="font-semibold text-[#111111] tabular-nums">
                          {formatCurrency(product.minimumAmount)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Maximum</span>
                        <span className="font-semibold text-[#111111] tabular-nums">
                          {formatCurrency(product.maximumAmount)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Link
                    to="/plans"
                    className="mt-6 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white text-sm font-medium hover:bg-[#E82127] transition-colors"
                  >
                    Inspect Terms &amp; Risks
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Platform Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <Layers className="w-6 h-6 text-[#E82127]" />
            <h2 className="text-lg font-bold text-[#111111]">Structured Product Governance</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">
              Every investment plan is configured by platform administrators with explicit minimum/maximum
              allocations, holding windows, and documented return methodologies.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <BarChart3 className="w-6 h-6 text-[#E82127]" />
            <h2 className="text-lg font-bold text-[#111111]">Indirect TSLA Benchmark Link</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">
              Exposure is explicitly <strong>indirect</strong>—linked to verified NASDAQ:TSLA market
              telemetry rather than conferring direct legal ownership of Tesla, Inc. common stock.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <Lock className="w-6 h-6 text-[#E82127]" />
            <h2 className="text-lg font-bold text-[#111111]">Manual Settlement Oversight</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">
              No balance is ever credited automatically from a screenshot or raw hash. Compliance admins
              verify network, token, amount, destination, and confirmations first.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-neutral-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">Workflow</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#111111] mt-1">
              How the Platform Operates
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div key={s.num} className="p-6 rounded-2xl bg-[#F5F5F5] border border-neutral-200">
                <span className="font-mono text-xs font-bold text-[#E82127]">{s.num}</span>
                <h3 className="mt-2 text-base font-bold text-[#111111]">{s.title}</h3>
                <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Compliance */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white dark:bg-[#141414] text-[#111111] dark:text-white border border-neutral-200 dark:border-neutral-800 rounded-3xl p-8 sm:p-12 grid lg:grid-cols-2 gap-8 items-center shadow-xs">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E82127]">
              <FileCheck2 className="w-4 h-4" /> Security &amp; Compliance Architecture
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#111111] dark:text-white">
              Built for verifiable ledger integrity—never hype.
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              Client code cannot alter balances, approve deposits, settle withdrawals, or elevate user
              roles. All financial state transitions run inside atomic server transactions with immutable
              audit trails.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
              <p className="font-semibold text-[#111111] dark:text-white">Role-Based Access Control</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Strict separation between investor accounts and compliance administrators.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
              <p className="font-semibold text-[#111111] dark:text-white">Double-Spend Protection</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Requested withdrawal funds are reserved immediately on the server.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
              <p className="font-semibold text-[#111111] dark:text-white">No Fabricated Metrics</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Historical records and verified adjustments are cleanly separated from projections.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
              <p className="font-semibold text-[#111111] dark:text-white">Regulatory Gate</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Live operations stay locked until brokerage &amp; custody approvals are verified.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#111111] text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-[#111111] cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-neutral-500 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-6 pb-4 text-sm text-neutral-600 leading-relaxed border-t border-neutral-100 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Contact CTA */}
      <section className="bg-white border-t border-neutral-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold text-[#111111]">Questions about compliance or onboarding?</h2>
            <p className="text-sm text-neutral-600 mt-1">
              Reach our support desk directly or open an auditable support ticket.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors"
          >
            Contact Support <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
