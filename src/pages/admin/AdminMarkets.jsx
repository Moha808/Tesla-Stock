import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { platformService } from '../../services/platformService';
import TeslaMarketWidget from '../../components/common/TeslaMarketWidget';

export default function AdminMarkets() {
  const [config, setConfig] = useState({
    marketSource: 'Yahoo Finance Live Chart Feed',
    marketSyncIntervalMinutes: 1,
    supportEmail: '',
    supportHours: '',
    whatsappNumber: '',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribePublicConfig((c) => {
      setConfig((prev) => ({ ...prev, ...c }));
    });
    return () => unsub();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    await platformService.adminUpdatePlatformConfig(config);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Market, WhatsApp &amp; Support Configuration</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Configure your admin WhatsApp deposit contact number, support email, and TSLA market feed.
        </p>
      </div>

      <TeslaMarketWidget compact />

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4 max-w-2xl">
        <h2 className="text-base font-bold text-[#111111]">WhatsApp Deposit &amp; Support Settings</h2>
        {saved && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Configuration updated and logged in audit trail.
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">
              Admin WhatsApp Number (with country code, e.g. +15551234567)
            </label>
            <input
              type="text"
              value={config.whatsappNumber || ''}
              onChange={(e) => setConfig({ ...config, whatsappNumber: e.target.value })}
              placeholder="+15551234567"
              className="w-full p-2.5 rounded-xl border border-neutral-300 font-mono"
            />
            <p className="mt-1 text-[11px] text-neutral-500">
              Displayed on the investor Deposit page so users can contact you on WhatsApp for a wallet address.
            </p>
          </div>
          <div>
            <label className="block font-semibold mb-1">Configured Market Data Source</label>
            <select
              value={config.marketSource}
              onChange={(e) => setConfig({ ...config, marketSource: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white"
            >
              <option value="Yahoo Finance Live Chart Feed">Yahoo Finance Live Chart Feed</option>
              <option value="Finnhub Real-Time Quote API">Finnhub Real-Time Quote API</option>
              <option value="Alpha Vantage Equity API">Alpha Vantage Equity API</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Sync Cache Interval (Minutes)</label>
            <input
              type="number"
              min="1"
              max="60"
              value={config.marketSyncIntervalMinutes}
              onChange={(e) => setConfig({ ...config, marketSyncIntervalMinutes: Number(e.target.value) })}
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Public Support Email</label>
            <input
              type="email"
              value={config.supportEmail}
              onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Support Operating Hours</label>
            <input
              type="text"
              value={config.supportHours}
              onChange={(e) => setConfig({ ...config, supportHours: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127] cursor-pointer"
        >
          Save Configuration
        </button>
      </form>
    </div>
  );
}
