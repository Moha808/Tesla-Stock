import TeslaMarketWidget from '../../components/common/TeslaMarketWidget';

export default function DashboardMarketPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">TSLA Market Overview</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Reference NASDAQ:TSLA market data synchronized from external APIs.
        </p>
      </div>
      <TeslaMarketWidget />
    </div>
  );
}
