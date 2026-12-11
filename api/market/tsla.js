const RANGE_INTERVAL_MAP = {
  '1d': '2m',
  '5d': '15m',
  '1mo': '1d',
  '3mo': '1d',
  '6mo': '1d',
  '1y': '1d',
};

function determineUsMarketStatus(now = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
    if (parts.weekday === 'Sat' || parts.weekday === 'Sun') return 'Closed (Weekend)';
    const mins = Number(parts.hour) * 60 + Number(parts.minute);
    if (mins >= 570 && mins < 960) return 'Open (Regular Session)';
    if (mins >= 240 && mins < 570) return 'Pre-Market';
    if (mins >= 960 && mins < 1200) return 'After-Hours';
    return 'Closed';
  } catch {
    return 'NASDAQ Market Feed';
  }
}

function formatPointLabel(tsSeconds, range) {
  const date = new Date(tsSeconds * 1000);
  if (range === '1d') {
    return date.toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  if (range === '5d') {
    return date.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return date.toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const requestedRange = String(req.query?.range || '1d');
    const range = Object.prototype.hasOwnProperty.call(RANGE_INTERVAL_MAP, requestedRange)
      ? requestedRange
      : '1d';
    const interval = RANGE_INTERVAL_MAP[range];
    const includePrePost = range === '1d' || range === '5d' ? 'true' : 'false';

    const upstream = `https://query1.finance.yahoo.com/v8/finance/chart/TSLA?range=${range}&interval=${interval}&includePrePost=${includePrePost}`;
    const response = await fetch(upstream, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; VoltEdgeCapital/1.0)',
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      return res.status(502).json({
        status: 'unavailable',
        error: `Upstream market data provider returned HTTP ${response.status}`,
      });
    }

    const json = await response.json();
    const result = json?.chart?.result?.[0];
    const meta = result?.meta;

    if (!meta || typeof meta.regularMarketPrice !== 'number') {
      return res.status(502).json({
        status: 'unavailable',
        error: 'Upstream market provider response did not include a TSLA price.',
      });
    }

    const timestamps = result.timestamp || [];
    const quotes = result.indicators?.quote?.[0] || {};
    const closes = quotes.close || [];
    const highs = quotes.high || [];
    const lows = quotes.low || [];
    const volumes = quotes.volume || [];
    const history = [];

    for (let i = 0; i < timestamps.length; i += 1) {
      if (typeof closes[i] === 'number' && Number.isFinite(closes[i])) {
        history.push({
          date: formatPointLabel(timestamps[i], range),
          timestamp: timestamps[i] * 1000,
          close: Number(closes[i].toFixed(2)),
          high: typeof highs[i] === 'number' ? Number(highs[i].toFixed(2)) : null,
          low: typeof lows[i] === 'number' ? Number(lows[i].toFixed(2)) : null,
          volume: typeof volumes[i] === 'number' ? volumes[i] : null,
        });
      }
    }

    let price = Number(meta.regularMarketPrice.toFixed(2));
    let prevCloseRaw = meta.chartPreviousClose ?? meta.previousClose;
    let source = 'Yahoo Finance Live Chart Feed';
    let timestamp = meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : new Date().toISOString();

    const finnhubKey = process.env.MARKET_API_KEY || process.env.FINNHUB_API_KEY;
    if (finnhubKey) {
      try {
        const qRes = await fetch(
          `https://finnhub.io/api/v1/quote?symbol=TSLA&token=${encodeURIComponent(finnhubKey)}`
        );
        if (qRes.ok) {
          const q = await qRes.json();
          if (typeof q?.c === 'number' && q.c > 0) {
            price = Number(q.c.toFixed(2));
            if (typeof q.pc === 'number' && q.pc > 0) prevCloseRaw = q.pc;
            if (q.t) timestamp = new Date(q.t * 1000).toISOString();
            source = 'Finnhub Real-Time Quote + Chart Feed';
          }
        }
      } catch {
        // Keep primary chart quote if optional Finnhub enrichment fails
      }
    }

    const prevClose = typeof prevCloseRaw === 'number' ? Number(prevCloseRaw.toFixed(2)) : null;
    const change = prevClose !== null ? Number((price - prevClose).toFixed(2)) : 0;
    const percentageChange =
      prevClose && prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

    return res.status(200).json({
      status: 'available',
      data: {
        symbol: 'TSLA',
        name: meta.longName || meta.shortName || 'Tesla, Inc.',
        exchange: meta.fullExchangeName || meta.exchangeName || 'NASDAQ',
        currency: meta.currency || 'USD',
        price,
        previousClose: prevClose,
        change,
        percentageChange,
        dayHigh:
          typeof meta.regularMarketDayHigh === 'number'
            ? Number(meta.regularMarketDayHigh.toFixed(2))
            : null,
        dayLow:
          typeof meta.regularMarketDayLow === 'number'
            ? Number(meta.regularMarketDayLow.toFixed(2))
            : null,
        volume: meta.regularMarketVolume ?? null,
        marketStatus: determineUsMarketStatus(),
        timestamp,
        source,
        range,
        interval,
        history,
      },
    });
  } catch (err) {
    return res.status(503).json({
      status: 'unavailable',
      error: err?.message || 'Failed to contact TSLA market data provider.',
    });
  }
}
