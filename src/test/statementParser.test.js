import { describe, it, expect } from 'vitest';
import {
  normalizeCurrency,
  normalizeDate,
  normalizeAmount,
  parseCsvTransactions,
  parseFreeTextTransactions,
} from '../services/statementParser';

describe('Statement parser (CSV & PDF text)', () => {
  it('normalizes currencies, dates, and amounts', () => {
    expect(normalizeCurrency('usdt')).toBe('USDT');
    expect(normalizeCurrency('Tether TRC20')).toBe('USDT');
    expect(normalizeCurrency('Bitcoin')).toBe('BTC');
    expect(normalizeCurrency('ETH')).toBeNull();

    expect(normalizeDate('2026-12-20')).toBe('2026-12-20');
    expect(normalizeDate('12/20/2026')).toBe('2026-12-20');
    expect(normalizeDate('invalid')).toBeNull();

    expect(normalizeAmount('$1,250.50')).toBe(1250.5);
    expect(normalizeAmount('0.025 BTC')).toBe(0.025);
    expect(normalizeAmount('-10')).toBeNull();
  });

  it('parses CSV with header row and skips unsupported rows', () => {
    const csv = [
      'Date,Amount,Currency,Description',
      '2026-12-18,"1,500.00",USDT,Deposit wire',
      '2026-12-19,0.05,BTC,Cold wallet transfer',
      '2026-12-20,2.5,ETH,Should be skipped',
    ].join('\n');

    const res = parseCsvTransactions(csv);
    expect(res.error).toBeNull();
    expect(res.skipped).toBe(1);
    expect(res.records).toHaveLength(2);
    expect(res.records[0]).toEqual({
      transactionDate: '2026-12-18',
      amount: 1500,
      currency: 'USDT',
      description: 'Deposit wire',
    });
    expect(res.records[1]).toEqual({
      transactionDate: '2026-12-19',
      amount: 0.05,
      currency: 'BTC',
      description: 'Cold wallet transfer',
    });
  });

  it('parses free-text PDF lines containing dates, amounts, and BTC/USDT', () => {
    const text = 'Statement Summary 2026-12-15 2,400.00 USDT 2026-12-16 0.12 BTC';
    const rows = parseFreeTextTransactions(text);
    expect(rows).toHaveLength(2);
    expect(rows[0].currency).toBe('USDT');
    expect(rows[0].amount).toBe(2400);
    expect(rows[1].currency).toBe('BTC');
    expect(rows[1].amount).toBe(0.12);
  });
});
