import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { parseYahooChartResponse, fetchTeslaMarketData } from '../services/marketService';
import TeslaMarketWidget from '../components/common/TeslaMarketWidget';

describe('Market data parsing and UI states', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses valid Yahoo Finance TSLA chart payloads accurately', () => {
    const sample = {
      chart: {
        result: [
          {
            meta: {
              symbol: 'TSLA',
              longName: 'Tesla, Inc.',
              exchangeName: 'NMS',
              currency: 'USD',
              regularMarketPrice: 250.5,
              chartPreviousClose: 245.0,
              regularMarketTime: 1700000000,
            },
            timestamp: [1699900000, 1700000000],
            indicators: {
              quote: [
                {
                  close: [245.0, 250.5],
                  high: [248.0, 252.0],
                  low: [243.0, 249.0],
                  volume: [100, 200],
                },
              ],
            },
          },
        ],
      },
    };
    const parsed = parseYahooChartResponse(sample, '3mo');
    expect(parsed.symbol).toBe('TSLA');
    expect(parsed.price).toBe(250.5);
    expect(parsed.change).toBe(5.5);
    expect(parsed.history).toHaveLength(2);
  });

  it('returns explicit unavailable/error status without fabricating prices on API failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ status: 'unavailable', error: 'Upstream offline' }),
      })
    );

    const res = await fetchTeslaMarketData({ range: '3mo' });
    expect(['unavailable', 'error']).toContain(res.status);
    expect(res.data).toBeUndefined();
  });

  it('renders unavailable-data state in TeslaMarketWidget when API fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    render(<TeslaMarketWidget />);
    await waitFor(() => {
      expect(screen.getByTestId('market-unavailable')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Live prices are never fabricated when the upstream market feed is unreachable/i)
    ).toBeInTheDocument();
  });

  it('renders live price, 1D/5D/1M/3M/6M/1Y controls, and LIVE 10s toggle when API returns available TSLA data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: 'available',
          data: {
            symbol: 'TSLA',
            name: 'Tesla, Inc.',
            exchange: 'NASDAQ',
            currency: 'USD',
            price: 342.15,
            previousClose: 335.0,
            change: 7.15,
            percentageChange: 2.13,
            marketStatus: 'NASDAQ Market Feed',
            timestamp: '2026-12-05T15:00:00.000Z',
            source: 'Yahoo Finance Public Chart Feed',
            range: '3mo',
            history: [
              { date: '2026-12-04', close: 335.0 },
              { date: '2026-12-05', close: 342.15 },
            ],
          },
        }),
      })
    );

    render(<TeslaMarketWidget />);
    await waitFor(() => {
      expect(screen.getByText('$342.15')).toBeInTheDocument();
    });
    expect(screen.getByText(/\+2\.13%/)).toBeInTheDocument();
    expect(screen.getByText(/LIVE • 10s/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '5D' })).toBeInTheDocument();
  });
});
