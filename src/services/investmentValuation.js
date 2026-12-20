/**
 * Computes transparent, benchmark-linked live valuation for user investments
 * based on the selected investment plan's participationRate and real TSLA market data.
 */

export function getPlanParticipationRate(item = {}) {
  if (typeof item.participationRate === 'number' && Number.isFinite(item.participationRate)) {
    return item.participationRate;
  }
  const id = String(item.productId || '').toLowerCase();
  const name = String(item.productName || item.name || '').toLowerCase();
  if (id.includes('mobility') || name.includes('mobility') || name.includes('reserve')) {
    return 0.25;
  }
  if (id.includes('gigafactory') || name.includes('gigafactory')) {
    return 0.6;
  }
  if (id.includes('ev_battery') || name.includes('battery') || name.includes('supply')) {
    return 0.75;
  }
  if (id.includes('clean_energy') || name.includes('megapack') || name.includes('energy storage')) {
    return 1.15;
  }
  if (id.includes('autonomy') || name.includes('autonomy') || name.includes('robotics')) {
    return 1.3;
  }
  if (id.includes('institutional') || name.includes('institutional')) {
    return 1.5;
  }
  return 1.0;
}

export function resolveEntryBenchmarkPrice(inv, marketData) {
  if (typeof inv?.entryBenchmarkPrice === 'number' && inv.entryBenchmarkPrice > 0) {
    return inv.entryBenchmarkPrice;
  }
  const history = marketData?.history || [];
  if (history.length > 0 && inv?.startDate) {
    const startMs = new Date(inv.startDate).getTime();
    if (!Number.isNaN(startMs)) {
      let closest = history[0];
      let bestDiff = Infinity;
      for (const pt of history) {
        const ptMs = pt.timestamp || new Date(pt.date).getTime();
        if (!Number.isNaN(ptMs)) {
          const diff = Math.abs(ptMs - startMs);
          if (diff < bestDiff) {
            bestDiff = diff;
            closest = pt;
          }
        }
      }
      if (typeof closest?.close === 'number' && closest.close > 0) {
        return closest.close;
      }
    }
  }
  if (typeof marketData?.previousClose === 'number' && marketData.previousClose > 0) {
    return marketData.previousClose;
  }
  return null;
}

export function computeLiveInvestmentValuation(inv, marketData) {
  const principal = Number(inv?.principalAmount || 0);
  const participationRate = getPlanParticipationRate(inv);

  if (inv?.status === 'matured' || inv?.status === 'closed' || inv?.status === 'cancelled') {
    const realized = Number(inv?.realizedReturn || 0);
    const pct = principal > 0 ? Number(((realized / principal) * 100).toFixed(2)) : 0;
    return {
      participationRate,
      entryPrice: inv?.entryBenchmarkPrice || null,
      livePrice: marketData?.price || null,
      benchmarkChangePct: pct,
      planReturnPct: pct,
      marketDelta: realized,
      manualUnrealized: 0,
      totalPnl: realized,
      currentValue: Math.max(0, Number((principal + realized).toFixed(2))),
    };
  }

  const entryPrice = resolveEntryBenchmarkPrice(inv, marketData);
  const livePrice = typeof marketData?.price === 'number' && marketData.price > 0 ? marketData.price : null;

  let benchmarkChangePct = 0;
  let planReturnPct = 0;
  let marketDelta = 0;

  if (entryPrice && livePrice && principal > 0) {
    benchmarkChangePct = ((livePrice - entryPrice) / entryPrice) * 100;
    planReturnPct = benchmarkChangePct * participationRate;
    marketDelta = Number(((principal * planReturnPct) / 100).toFixed(2));
  }

  const manualUnrealized = Number(inv?.unrealizedReturn || 0);
  const totalPnl = Number((marketDelta + manualUnrealized).toFixed(2));
  const currentValue = Math.max(0, Number((principal + totalPnl).toFixed(2)));

  return {
    participationRate,
    entryPrice,
    livePrice,
    benchmarkChangePct: Number(benchmarkChangePct.toFixed(2)),
    planReturnPct: Number(planReturnPct.toFixed(2)),
    marketDelta,
    manualUnrealized,
    totalPnl,
    currentValue,
  };
}
