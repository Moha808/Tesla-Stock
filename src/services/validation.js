/**
 * Shared validation helpers used across UI forms, Firestore transactions, and tests.
 */

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password) {
  const errors = [];
  if (typeof password !== 'string' || password.length < 4) {
    errors.push('Password must be at least 4 characters long.');
  }
  return { valid: errors.length === 0, errors };
}

export function isValidPositiveAmount(amount, min = 0.01, max = 10_000_000) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return false;
  return num >= min && num <= max;
}

export function normalizeTxHash(hash) {
  if (typeof hash !== 'string') return '';
  return hash.trim().toLowerCase();
}

export function isValidTxHash(hash) {
  const clean = (hash || '').trim();
  // Accept realistic EVM/BTC/TRC20 hashes (32 to 128 hex or alphanumeric chars)
  return /^(0x)?[a-fA-F0-9]{16,128}$/.test(clean);
}

export function isValidCryptoAddress(address, asset = '') {
  const clean = (address || '').trim();
  if (clean.length < 20 || clean.length > 100 || /\s/.test(clean)) {
    return false;
  }
  const upperAsset = asset.toUpperCase();
  if (upperAsset === 'USDT' || upperAsset === 'USDT-TRC20' || upperAsset === 'TRC20') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(clean);
  }
  if (upperAsset === 'BTC') {
    return /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(clean);
  }
  return /^[a-zA-Z0-9:_-]{20,100}$/.test(clean);
}

export function validateProofFile(file) {
  if (!file) return { valid: true };
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
  const maxBytes = 5 * 1024 * 1024;
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Proof file must be PNG, JPEG, WEBP, or PDF.' };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: 'Proof file must be 5 MB or smaller.' };
  }
  return { valid: true };
}

export function formatCurrency(value, currency = 'USD') {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateTime(isoOrMs) {
  if (!isoOrMs) return '—';
  const date = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(isoOrMs) {
  if (!isoOrMs) return '—';
  const date = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}
