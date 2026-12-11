import { describe, it, expect } from 'vitest';
import { computeLiveInvestmentValuation, getPlanParticipationRate } from '../services/investmentValuation';

describe('Plan-responsive investment valuation', () => {
  it('resolves plan sensitivity rates accurately', () => {
    expect(getPlanParticipationRate({ productId: 'tsla_structured_sleeve_90d' })).toBe(1.0);
    expect(getPlanParticipationRate({ productId: 'ev_battery_supply_180d' })).toBe(0.75);
    expect(getPlanParticipationRate({ productId: 'mobility_liquidity_reserve_60d' })).toBe(0.25);
  });

  it('increases and decreases investment value according to chosen plan sensitivity and live TSLA price', () => {
    const marketUp = { price: 220, previousClose: 200 }; // +10% TSLA move
    const marketDown = { price: 180, previousClose: 200 }; // -10% TSLA move

    const inv1x = {
      productId: 'tsla_structured_sleeve_90d',
      principalAmount: 1000,
      entryBenchmarkPrice: 200,
      participationRate: 1.0,
      status: 'active',
    };
    const inv075x = {
      productId: 'ev_battery_supply_180d',
      principalAmount: 1000,
      entryBenchmarkPrice: 200,
      participationRate: 0.75,
      status: 'active',
    };
    const inv025x = {
      productId: 'mobility_liquidity_reserve_60d',
      principalAmount: 1000,
      entryBenchmarkPrice: 200,
      participationRate: 0.25,
      status: 'active',
    };

    expect(computeLiveInvestmentValuation(inv1x, marketUp).currentValue).toBe(1100);
    expect(computeLiveInvestmentValuation(inv075x, marketUp).currentValue).toBe(1075);
    expect(computeLiveInvestmentValuation(inv025x, marketUp).currentValue).toBe(1025);

    expect(computeLiveInvestmentValuation(inv1x, marketDown).currentValue).toBe(900);
    expect(computeLiveInvestmentValuation(inv075x, marketDown).currentValue).toBe(925);
    expect(computeLiveInvestmentValuation(inv025x, marketDown).currentValue).toBe(975);
  });

  it('resolves entry benchmark price from historical candles for older investments', () => {
    const inv = {
      productId: 'ev_battery_supply_180d',
      productName: 'EV & Battery Supply Chain Allocation (180D)',
      principalAmount: 1000,
      startDate: '2026-12-09T12:00:00.000Z',
      status: 'active',
    };
    const market = {
      price: 360,
      history: [
        { date: '2026-12-08', close: 300 },
        { date: '2026-12-09', close: 320 },
        { date: '2026-12-10', close: 350 },
      ],
    };
    const val = computeLiveInvestmentValuation(inv, market);
    // 320 -> 360 is +12.5% * 0.75 = +9.375% => +$93.75
    expect(val.entryPrice).toBe(320);
    expect(val.totalPnl).toBe(93.75);
    expect(val.currentValue).toBe(1093.75);
  });
});
