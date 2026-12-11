import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../config/constants';
import { platformService } from '../../services/platformService';

export default function Footer() {
  const [config, setConfig] = useState(null);

  useEffect(() => {
    const unsub = platformService.subscribePublicConfig(setConfig);
    return () => unsub();
  }, []);

  return (
    <footer className="bg-[#111111] text-neutral-300 border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#E82127] flex items-center justify-center text-white font-bold">
                VE
              </div>
              <span className="text-white font-bold text-lg">{BRAND.name}</span>
            </div>
            <p className="text-sm text-neutral-400 max-w-md leading-relaxed">
              {BRAND.tagline}. Built as a compliant investment-management architecture with transparent
              risk disclosures, administrator verification controls, and real-time TSLA market telemetry.
            </p>
            <p className="text-xs text-neutral-500 max-w-lg leading-relaxed">
              {BRAND.disclaimerShort} This platform does not offer direct equity ownership of Tesla, Inc.
              shares or guaranteed financial returns.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">Platform</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/plans" className="hover:text-white transition-colors">
                  Investment Plans
                </Link>
              </li>
              <li>
                <Link to="/markets" className="hover:text-white transition-colors">
                  TSLA Market Overview
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact & Support
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Legal & Contact
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/legal/terms" className="hover:text-white transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/legal/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/legal/risk" className="hover:text-white transition-colors">
                  Risk Disclosure
                </Link>
              </li>
              <li className="pt-2 text-xs text-neutral-400">
                Support Email:{' '}
                <span className="text-neutral-200 font-mono">
                  {config?.supportEmail || 'support@voltedgecapital.com'}
                </span>
              </li>
              <li className="text-xs text-neutral-500">
                Hours: {config?.supportHours || 'Mon–Fri, 08:00–18:00 UTC'}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <p>Independent Tesla-linked market intelligence &amp; portfolio management platform.</p>
        </div>
      </div>
    </footer>
  );
}
