import TeslaMarketWidget from '../../components/common/TeslaMarketWidget';

export default function MarketsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">Live Market Feed</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#111111]">Tesla (TSLA) Market Overview</h1>
        <p className="text-sm sm:text-base text-neutral-600">
          Real-time / delayed benchmark telemetry retrieved from upstream market APIs. Unavailable feeds
          are clearly reported without synthetic price substitution.
        </p>
      </div>

      <TeslaMarketWidget />
    </div>
  );
}
