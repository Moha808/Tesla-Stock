/**
 * Client-side CSV and PDF transaction statement parser.
 * Extracts normalized { transactionDate, amount, currency, description } records
 * limited to supported statement currencies (BTC, USDT).
 */

const ALLOWED_CURRENCIES = ['BTC', 'USDT'];

export function normalizeCurrency(raw) {
  const clean = String(raw || '')
    .trim()
    .toUpperCase();
  if (clean.includes('USDT') || clean.includes('TETHER') || clean.includes('TRC20')) {
    return 'USDT';
  }
  if (clean.includes('BTC') || clean.includes('BITCOIN')) {
    return 'BTC';
  }
  return ALLOWED_CURRENCIES.includes(clean) ? clean : null;
}

export function normalizeDate(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return null;

  // YYYY-MM-DD or YYYY/MM/DD (with optional time)
  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const mm = String(Number(m)).padStart(2, '0');
    const dd = String(Number(d)).padStart(2, '0');
    const dt = new Date(`${y}-${mm}-${dd}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.getUTCMonth() + 1 === Number(m)) {
      return `${y}-${mm}-${dd}`;
    }
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  const slashMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = slashMatch[3];
    // Assume MM/DD/YYYY unless first number > 12 (then DD/MM/YYYY)
    const month = a > 12 ? b : a;
    const day = a > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      return `${y}-${mm}-${dd}`;
    }
  }

  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function normalizeAmount(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[$,\s]/g, '')
    .replace(/^(BTC|USDT)/i, '')
    .replace(/(BTC|USDT)$/i, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Number(num.toFixed(8));
}

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvTransactions(csvText) {
  const lines = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { records: [], skipped: 0, error: 'CSV file is empty.' };
  }

  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCols.some((c) =>
    /^(date|transaction ?date|tx ?date|amount|value|currency|asset|coin|note|description|memo)$/.test(
      c
    )
  );

  let dateIdx = 0;
  let amountIdx = 1;
  let currencyIdx = 2;
  let descIdx = 3;
  let startRow = 0;

  if (hasHeader) {
    startRow = 1;
    dateIdx = firstCols.findIndex((c) => c.includes('date'));
    amountIdx = firstCols.findIndex((c) => c.includes('amount') || c.includes('value'));
    currencyIdx = firstCols.findIndex(
      (c) => c.includes('currency') || c.includes('asset') || c.includes('coin')
    );
    descIdx = firstCols.findIndex(
      (c) => c.includes('desc') || c.includes('note') || c.includes('memo') || c.includes('ref')
    );
    if (dateIdx < 0) dateIdx = 0;
    if (amountIdx < 0) amountIdx = 1;
    if (currencyIdx < 0) currencyIdx = 2;
  }

  const records = [];
  let skipped = 0;

  for (let i = startRow; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const transactionDate = normalizeDate(cols[dateIdx]);
    const amount = normalizeAmount(cols[amountIdx]);
    const currency = normalizeCurrency(cols[currencyIdx]);
    const description = descIdx >= 0 && cols[descIdx] ? String(cols[descIdx]).slice(0, 240) : '';

    if (!transactionDate || !amount || !currency) {
      skipped += 1;
      continue;
    }

    records.push({
      transactionDate,
      amount,
      currency,
      description,
    });
  }

  return {
    records,
    skipped,
    error:
      records.length === 0
        ? 'No valid BTC/USDT transactions found. Expected columns: Date, Amount, Currency (BTC or USDT).'
        : null,
  };
}

function extractPdfStringTokens(text) {
  const tokens = [];
  // Match literal strings inside parentheses in PDF content streams
  const regex = /\((?:\\.|[^\\()])*\)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const unescaped = match[0]
      .slice(1, -1)
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
    if (unescaped.trim()) {
      tokens.push(unescaped);
    }
  }
  return tokens;
}

async function tryInflateStream(bytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const format of ['deflate', 'deflate-raw']) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const reader = ds.readable.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.length;
        if (total > 5_000_000) break;
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      return new TextDecoder('latin1').decode(merged);
    } catch {
      // try next deflate format
    }
  }
  return null;
}

export async function extractTextFromPdf(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const raw = new TextDecoder('latin1').decode(bytes);
  const collected = [];

  // 1) Check plain uncompressed text operators
  collected.push(...extractPdfStringTokens(raw));

  // 2) Attempt inflating FlateDecode streams via browser DecompressionStream
  let searchPos = 0;
  while (searchPos < raw.length) {
    const streamIdx = raw.indexOf('stream', searchPos);
    if (streamIdx === -1) break;
    let dataStart = streamIdx + 6;
    if (raw[dataStart] === '\r' && raw[dataStart + 1] === '\n') dataStart += 2;
    else if (raw[dataStart] === '\n' || raw[dataStart] === '\r') dataStart += 1;

    const endIdx = raw.indexOf('endstream', dataStart);
    if (endIdx === -1) break;
    let dataEnd = endIdx;
    while (dataEnd > dataStart && (raw[dataEnd - 1] === '\n' || raw[dataEnd - 1] === '\r')) {
      dataEnd -= 1;
    }

    const slice = bytes.subarray(dataStart, dataEnd);
    const inflated = await tryInflateStream(slice);
    if (inflated) {
      collected.push(...extractPdfStringTokens(inflated));
    }
    searchPos = endIdx + 9;
  }

  return collected.join(' ');
}

export function parseFreeTextTransactions(text) {
  const normalized = String(text || '')
    .replace(/\r\n|\r/g, '\n')
    .replace(/[ \t]+/g, ' ');

  const records = [];
  const seen = new Set();

  // Pattern: date ... amount ... currency  (either line-by-line or space-separated tokens)
  const entryRegex =
    /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})[^A-Za-z0-9\n$]*\$?([0-9][0-9,]*(?:\.[0-9]+)?)\s*,?\s*(BTC|USDT|Bitcoin|Tether)/gi;

  let match;
  while ((match = entryRegex.exec(normalized)) !== null) {
    const transactionDate = normalizeDate(match[1]);
    const amount = normalizeAmount(match[2]);
    const currency = normalizeCurrency(match[3]);
    if (!transactionDate || !amount || !currency) continue;
    const key = `${transactionDate}|${amount}|${currency}|${records.length}`;
    if (!seen.has(key)) {
      seen.add(key);
      records.push({
        transactionDate,
        amount,
        currency,
        description: 'Imported from PDF statement',
      });
    }
  }

  // Fallback: try CSV-like lines if regex above missed comma/whitespace variations
  if (records.length === 0) {
    const altRegex =
      /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})[\s,|;-]+(BTC|USDT)[\s,|;-]+\$?([0-9][0-9,]*(?:\.[0-9]+)?)/gi;
    while ((match = altRegex.exec(normalized)) !== null) {
      const transactionDate = normalizeDate(match[1]);
      const currency = normalizeCurrency(match[2]);
      const amount = normalizeAmount(match[3]);
      if (!transactionDate || !amount || !currency) continue;
      records.push({
        transactionDate,
        amount,
        currency,
        description: 'Imported from PDF statement',
      });
    }
  }

  return records;
}

export async function parseStatementFile(file) {
  if (!file) {
    return { records: [], skipped: 0, source: null, error: 'No file selected.' };
  }
  const name = String(file.name || '').toLowerCase();
  const type = String(file.type || '').toLowerCase();

  if (name.endsWith('.csv') || type.includes('csv')) {
    const text = await file.text();
    const res = parseCsvTransactions(text);
    return { ...res, source: 'csv_upload' };
  }

  if (name.endsWith('.pdf') || type.includes('pdf')) {
    const buffer = await file.arrayBuffer();
    const text = await extractTextFromPdf(buffer);
    const records = parseFreeTextTransactions(text);
    if (records.length === 0) {
      return {
        records: [],
        skipped: 0,
        source: 'pdf_upload',
        error:
          'Could not extract BTC/USDT rows from this PDF (it may be scanned/image-only). Please upload a text-based PDF or CSV file with Date, Amount, and Currency (BTC or USDT).',
      };
    }
    return { records, skipped: 0, source: 'pdf_upload', error: null };
  }

  return {
    records: [],
    skipped: 0,
    source: null,
    error: 'Unsupported file format. Please upload a .csv or .pdf file.',
  };
}
