import { describe, it, expect } from 'vitest';
import {
  isValidEmail,
  validatePassword,
  isValidPositiveAmount,
  isValidTxHash,
  normalizeTxHash,
  isValidCryptoAddress,
  validateProofFile,
} from '../services/validation';

describe('Validation helpers', () => {
  it('validates email addresses accurately', () => {
    expect(isValidEmail('investor@example.com')).toBe(true);
    expect(isValidEmail('bad-email')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('validates passwords with at least 4 characters', () => {
    expect(validatePassword('1234').valid).toBe(true);
    expect(validatePassword('pass12').valid).toBe(true);
    expect(validatePassword('123').valid).toBe(false);
    expect(validatePassword('').valid).toBe(false);
  });

  it('validates positive numeric amounts within bounds', () => {
    expect(isValidPositiveAmount(500, 10, 1000)).toBe(true);
    expect(isValidPositiveAmount(5, 10, 1000)).toBe(false);
    expect(isValidPositiveAmount(-100, 10, 1000)).toBe(false);
    expect(isValidPositiveAmount(NaN, 10, 1000)).toBe(false);
  });

  it('validates and normalizes blockchain transaction hashes', () => {
    expect(isValidTxHash('0xABCDEF1234567890abcdef1234567890')).toBe(true);
    expect(isValidTxHash('short')).toBe(false);
    expect(normalizeTxHash('  0xABC123  ')).toBe('0xabc123');
  });

  it('validates BTC and USDT (TRC20) destination wallet addresses', () => {
    expect(isValidCryptoAddress('TXTPtuVdXfS4CyQKmSjS6df2UAJ7zQ2jo7', 'USDT')).toBe(true);
    expect(isValidCryptoAddress('not-a-trc20-address', 'USDT')).toBe(false);
    expect(isValidCryptoAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', 'BTC')).toBe(true);
    expect(isValidCryptoAddress('invalid btc addr', 'BTC')).toBe(false);
  });

  it('validates proof receipt file type and max 5MB size', () => {
    expect(validateProofFile({ type: 'image/png', size: 1024 }).valid).toBe(true);
    expect(validateProofFile({ type: 'application/pdf', size: 2 * 1024 * 1024 }).valid).toBe(true);
    expect(validateProofFile({ type: 'application/x-msdownload', size: 100 }).valid).toBe(false);
    expect(validateProofFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 }).valid).toBe(false);
  });
});
