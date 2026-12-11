const MARKET_CACHE_KEY = 'voltedge_tsla_market_cache_v1';

/**
 * Fetches TSLA market quote and historical/intraday candles from real upstream APIs
 * via /api/market/tsla (Vite dev/preview proxy locally, Vercel Serverless Function in production)
 * or Finnhub when configured. Never fabricates live market prices.
 */
export async function fetchTeslaMarketData({ range = '1d' } = {}) {
  const finnhubKey = import.meta.env.VITE_FINNHUB_API_KEY;
  const proxyUrl = import.meta.env.VITE_MARKET_PROXY_URL;

  try {
    if (proxyUrl) {
      const res = await fetch(`${proxyUrl}?symbol=TSLA&range=${encodeURIComponent(range)}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Market proxy returned HTTP ${res.status}`);
      const payload = await res.json();
      const data = payload?.data || payload;
      if (data?.price) {
        saveLocalCache(data);
        return { status: 'available', data };
      }
    }

    const apiRes = await fetch(`/api/market/tsla?range=${encodeURIComponent(range)}`, {
      cache: 'no-store',
    });
    if (apiRes.ok) {
      const payload = await apiRes.json();
      if (payload?.status === 'available' && payload?.data?.price) {
        saveLocalCache(payload.data);
        return { status: 'available', data: payload.data };
      }
      if (!finnhubKey) {
        return {
          status: payload?.status || 'unavailable',
          error: payload?.error || 'Live TSLA market feed is currently unavailable.',
        };
      }
    }

    if (finnhubKey) {
      const quoteRes = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=TSLA&token=${encodeURIComponent(finnhubKey)}`,
        { cache: 'no-store' }
      );
      if (!quoteRes.ok) throw new Error(`Finnhub API returned HTTP ${quoteRes.status}`);
      const q = await quoteRes.json();
      if (typeof q?.c === 'number' && q.c > 0) {
        const parsed = {
          symbol: 'TSLA',
          name: 'Tesla, Inc.',
          exchange: 'NASDAQ',
          currency: 'USD',
          price: q.c,
          previousClose: q.pc,
          change: Number((q.c - q.pc).toFixed(2)),
          percentageChange: Number((((q.c - q.pc) / q.pc) * 100).toFixed(2)),
          dayHigh: q.h,
          dayLow: q.l,
          open: q.o,
          marketStatus: determineUsMarketStatus(),
          timestamp: new Date((q.t || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
          source: 'Finnhub Real-Time Quote API',
          range,
          history: [],
        };
        saveLocalCache(parsed);
        return { status: 'available', data: parsed };
      }
    }

    return {
      status: 'unavailable',
      error: 'Live TSLA market feed is temporarily unavailable.',
    };
  } catch (err) {
    return {
      status: 'error',
      error: err?.message || 'Network error while retrieving TSLA market data.',
    };
  }
}

export function subscribeTeslaLiveTrades(onTick) {
  const finnhubKey = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!finnhubKey || typeof WebSocket === 'undefined') {
    return () => {};
  }

  let socket;
  let closed = false;
  try {
    socket = new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(finnhubKey)}`);
    socket.addEventListener('open', () => {
      if (!closed) {
        socket.send(JSON.stringify({ type: 'subscribe', symbol: 'TSLA' }));
      }
    });
    socket.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'trade' && Array.isArray(msg.data) && msg.data.length > 0) {
          const latest = msg.data[msg.data.length - 1];
          if (typeof latest?.p === 'number') {
            onTick({
              price: Number(latest.p.toFixed(2)),
              timestamp: new Date(latest.t || Date.now()).toISOString(),
            });
          }
        }
      } catch {
        // ignore malformed ticks
      }
    });
  } catch {
    return () => {};
  }

  return () => {
    closed = true;
    try {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'unsubscribe', symbol: 'TSLA' }));
      }
      socket?.close();
    } catch {
      // ignore close errors
    }
  };
}

export function getLastVerifiedMarketCache() {
  try {
    const raw = localStorage.getItem(MARKET_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.price ? parsed : null;
  } catch {
    return null;
  }
}

function saveLocalCache(data) {
  try {
    localStorage.setItem(MARKET_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function determineUsMarketStatus(now = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
    const day = parts.weekday;
    if (day === 'Sat' || day === 'Sun') return 'Closed (Weekend)';
    const mins = Number(parts.hour) * 60 + Number(parts.minute);
    if (mins >= 570 && mins < 960) return 'Open (Regular Session)';
    if (mins >= 240 && mins < 570) return 'Pre-Market';
    if (mins >= 960 && mins < 1200) return 'After-Hours';
    return 'Closed';
  } catch {
    return 'Status Unknown';
  }
}

export function parseYahooChartResponse(json, range = '1d') {
  const result = json?.chart?.result?.[0];
  if (!result || !result.meta) return null;
  const meta = result.meta;
  const price = meta.regularMarketPrice;
  const prevClose = meta.chartPreviousClose ?? meta.previousClose;
  if (typeof price !== 'number' || !Number.isFinite(price)) return null;

  const timestamps = result.timestamp || [];
  const quotes = result.indicators?.quote?.[0] || {};
  const closes = quotes.close || [];
  const highs = quotes.high || [];
  const lows = quotes.low || [];
  const volumes = quotes.volume || [];

  const history = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const c = closes[i];
    if (typeof c === 'number' && Number.isFinite(c)) {
      history.push({
        date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
        close: Number(c.toFixed(2)),
        high: typeof highs[i] === 'number' ? Number(highs[i].toFixed(2)) : null,
        low: typeof lows[i] === 'number' ? Number(lows[i].toFixed(2)) : null,
        volume: typeof volumes[i] === 'number' ? volumes[i] : null,
      });
    }
  }

  const change = typeof prevClose === 'number' ? Number((price - prevClose).toFixed(2)) : 0;
  const percentageChange =
    typeof prevClose === 'number' && prevClose > 0
      ? Number(((change / prevClose) * 100).toFixed(2))
      : 0;

  return {
    symbol: meta.symbol || 'TSLA',
    name: meta.longName || meta.shortName || 'Tesla, Inc.',
    exchange: meta.fullExchangeName || meta.exchangeName || 'NASDAQ',
    currency: meta.currency || 'USD',
    price: Number(price.toFixed(2)),
    previousClose: typeof prevClose === 'number' ? Number(prevClose.toFixed(2)) : null,
    change,
    percentageChange,
    dayHigh: typeof meta.regularMarketDayHigh === 'number' ? Number(meta.regularMarketDayHigh.toFixed(2)) : null,
    dayLow: typeof meta.regularMarketDayLow === 'number' ? Number(meta.regularMarketDayLow.toFixed(2)) : null,
    volume: meta.regularMarketVolume ?? null,
    marketStatus: determineUsMarketStatus(),
    timestamp: meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : new Date().toISOString(),
    source: 'Yahoo Finance Chart API (Live/Delayed Feed)',
    range,
    history,
  };
}
