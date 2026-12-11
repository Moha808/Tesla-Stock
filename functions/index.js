const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const {
  isValidPositiveAmount,
  normalizeTxHash,
  isValidTxHash,
  isValidCryptoAddress,
} = require('./lib/validators');

initializeApp();
const db = getFirestore();
const adminAuth = getAuth();

async function assertAuthenticated(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const userSnap = await db.collection('users').doc(request.auth.uid).get();
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'User profile not found.');
  }
  const user = userSnap.data();
  if (user.accountStatus === 'suspended') {
    throw new HttpsError('permission-denied', 'Account is suspended.');
  }
  return { uid: request.auth.uid, user };
}

async function assertAdmin(request) {
  const { uid, user } = await assertAuthenticated(request);
  const hasAdminClaim = request.auth.token?.role === 'admin';
  if (user.role !== 'admin' && !hasAdminClaim) {
    throw new HttpsError('permission-denied', 'Administrator privileges required.');
  }
  return { uid, user };
}

async function writeAuditLog(txOrDb, { administratorId, action, affectedUserId = null, affectedRecordId = null, metadata = {} }) {
  const ref = db.collection('auditLogs').doc();
  const entry = {
    logId: ref.id,
    administratorId,
    action,
    affectedUserId,
    affectedRecordId,
    metadata,
    timestamp: new Date().toISOString(),
  };
  if (typeof txOrDb.set === 'function') {
    txOrDb.set(ref, entry);
  } else {
    await ref.set(entry);
  }
  return entry;
}

async function enqueueEmail(txOrDb, { to, subject, body, eventType }) {
  const ref = db.collection('mailQueue').doc();
  const payload = {
    mailId: ref.id,
    to,
    subject,
    body,
    eventType,
    status: 'queued',
    createdAt: new Date().toISOString(),
  };
  if (typeof txOrDb.set === 'function') {
    txOrDb.set(ref, payload);
  } else {
    await ref.set(payload);
  }
}

/**
 * 1. Submit Cryptocurrency Deposit Request (User)
 * Never credits user balance on submission. Prevents duplicate transaction hashes.
 */
exports.submitDepositRequest = onCall(async (request) => {
  const { uid, user } = await assertAuthenticated(request);
  const { assetId, amount, transactionHash, proofUrl = null, notes = '' } = request.data || {};

  if (!assetId || typeof assetId !== 'string') {
    throw new HttpsError('invalid-argument', 'Valid cryptocurrency asset selection is required.');
  }
  if (!isValidPositiveAmount(amount, 10, 5000000)) {
    throw new HttpsError('invalid-argument', 'Deposit amount must be between $10 and $5,000,000.');
  }
  if (!isValidTxHash(transactionHash)) {
    throw new HttpsError('invalid-argument', 'A valid blockchain transaction hash is required.');
  }

  const normalizedHash = normalizeTxHash(transactionHash);
  const assetSnap = await db.collection('cryptoSettings').doc(assetId).get();
  if (!assetSnap.exists || !assetSnap.data().enabled) {
    throw new HttpsError('failed-precondition', 'Selected deposit asset is currently disabled.');
  }
  const assetConfig = assetSnap.data();
  const configSnap = await db.collection('platformConfig').doc('general').get();
  const liveOperationsEnabled = Boolean(configSnap.exists && configSnap.data().liveOperationsEnabled);

  const depositRef = db.collection('deposits').doc();
  const hashRef = db.collection('depositHashes').doc(normalizedHash);
  const txRef = db.collection('transactions').doc();
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const existingHash = await tx.get(hashRef);
    if (existingHash.exists) {
      throw new HttpsError('already-exists', 'This transaction hash has already been submitted.');
    }

    tx.set(hashRef, {
      depositId: depositRef.id,
      userId: uid,
      createdAt: now,
    });

    tx.set(depositRef, {
      depositId: depositRef.id,
      userId: uid,
      userEmail: user.email,
      asset: assetConfig.symbol,
      assetId,
      network: assetConfig.network,
      destinationAddress: assetConfig.walletAddress,
      amount: Number(Number(amount).toFixed(2)),
      transactionHash: transactionHash.trim(),
      normalizedHash,
      proofUrl,
      userNotes: String(notes || '').slice(0, 500),
      status: 'pending',
      isSimulated: !liveOperationsEnabled,
      reviewedBy: null,
      reviewedAt: null,
      verificationNotes: '',
      createdAt: now,
    });

    tx.set(txRef, {
      transactionId: txRef.id,
      userId: uid,
      transactionType: 'deposit_request',
      amount: Number(Number(amount).toFixed(2)),
      currency: 'USD',
      asset: assetConfig.symbol,
      reference: depositRef.id,
      status: 'pending',
      isSimulated: !liveOperationsEnabled,
      createdAt: now,
    });
  });

  await enqueueEmail(db, {
    to: user.email,
    subject: `Deposit Request Received (${depositRef.id})`,
    body: `Your deposit request for $${Number(amount).toFixed(2)} via ${assetConfig.symbol} (${assetConfig.network}) has been logged for manual administrator verification.`,
    eventType: 'deposit_submitted',
  });

  return { depositId: depositRef.id, status: 'pending', isSimulated: !liveOperationsEnabled };
});

/**
 * 2. Review & Approve/Reject Deposit (Admin Only)
 */
exports.reviewDeposit = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { depositId, decision, verificationNotes = '', checklist = {} } = request.data || {};

  if (!depositId || !['under_review', 'approved', 'rejected'].includes(decision)) {
    throw new HttpsError('invalid-argument', 'Invalid deposit review decision.');
  }

  const depositRef = db.collection('deposits').doc(depositId);
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(depositRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Deposit request not found.');
    }
    const deposit = snap.data();
    if (!['pending', 'under_review'].includes(deposit.status)) {
      throw new HttpsError('failed-precondition', `Deposit already finalized with status "${deposit.status}".`);
    }

    if (decision === 'approved') {
      const requiredChecks = ['networkVerified', 'amountVerified', 'addressVerified', 'confirmationsVerified'];
      const missing = requiredChecks.filter((key) => checklist[key] !== true);
      if (missing.length > 0) {
        throw new HttpsError(
          'failed-precondition',
          'All independent verification checks (network, amount, destination address, confirmations) must be confirmed before approval.'
        );
      }
    }

    const userRef = db.collection('users').doc(deposit.userId);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'Depositor profile missing.');
    }

    tx.update(depositRef, {
      status: decision,
      reviewedBy: adminId,
      reviewedAt: now,
      verificationNotes: String(verificationNotes || '').slice(0, 1000),
      verificationChecklist: checklist,
    });

    if (decision === 'approved') {
      tx.update(userRef, {
        availableBalance: FieldValue.increment(deposit.amount),
        totalDeposited: FieldValue.increment(deposit.amount),
      });
      const ledgerRef = db.collection('transactions').doc();
      tx.set(ledgerRef, {
        transactionId: ledgerRef.id,
        userId: deposit.userId,
        transactionType: 'deposit_credited',
        amount: deposit.amount,
        currency: 'USD',
        asset: deposit.asset,
        reference: depositId,
        status: 'completed',
        isSimulated: Boolean(deposit.isSimulated),
        createdAt: now,
      });
    } else if (decision === 'rejected') {
      const ledgerRef = db.collection('transactions').doc();
      tx.set(ledgerRef, {
        transactionId: ledgerRef.id,
        userId: deposit.userId,
        transactionType: 'deposit_rejected',
        amount: deposit.amount,
        currency: 'USD',
        asset: deposit.asset,
        reference: depositId,
        status: 'rejected',
        isSimulated: Boolean(deposit.isSimulated),
        createdAt: now,
      });
    }

    await writeAuditLog(tx, {
      administratorId: adminId,
      action: `deposit_${decision}`,
      affectedUserId: deposit.userId,
      affectedRecordId: depositId,
      metadata: { amount: deposit.amount, verificationNotes },
    });
  });

  return { depositId, status: decision };
});

/**
 * 3. Submit Withdrawal Request (User)
 * Checks server-side balance & reserves funds to prevent double spending.
 */
exports.submitWithdrawalRequest = onCall(async (request) => {
  const { uid, user } = await assertAuthenticated(request);
  const { assetId, amount, destinationAddress, idempotencyKey } = request.data || {};

  if (!assetId || !isValidPositiveAmount(amount, 20, 5000000)) {
    throw new HttpsError('invalid-argument', 'Withdrawal amount must be between $20 and $5,000,000.');
  }

  const assetSnap = await db.collection('cryptoSettings').doc(assetId).get();
  if (!assetSnap.exists || !assetSnap.data().enabled) {
    throw new HttpsError('failed-precondition', 'Selected withdrawal method is disabled.');
  }
  const assetConfig = assetSnap.data();

  if (!isValidCryptoAddress(destinationAddress, assetConfig.symbol)) {
    throw new HttpsError('invalid-argument', `Invalid ${assetConfig.symbol} destination wallet address.`);
  }

  const numericAmount = Number(Number(amount).toFixed(2));
  const withdrawalId = idempotencyKey ? `wd_${uid}_${String(idempotencyKey).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}` : db.collection('withdrawals').doc().id;
  const withdrawalRef = db.collection('withdrawals').doc(withdrawalId);
  const userRef = db.collection('users').doc(uid);
  const txRef = db.collection('transactions').doc();
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const existingWd = await tx.get(withdrawalRef);
    if (existingWd.exists) {
      throw new HttpsError('already-exists', 'Duplicate withdrawal submission detected.');
    }
    const uSnap = await tx.get(userRef);
    const uData = uSnap.data();
    if ((uData.availableBalance || 0) < numericAmount) {
      throw new HttpsError('failed-precondition', 'Insufficient available balance for this withdrawal.');
    }

    tx.update(userRef, {
      availableBalance: FieldValue.increment(-numericAmount),
      reservedBalance: FieldValue.increment(numericAmount),
    });

    tx.set(withdrawalRef, {
      withdrawalId,
      userId: uid,
      userEmail: user.email,
      asset: assetConfig.symbol,
      assetId,
      network: assetConfig.network,
      amount: numericAmount,
      destinationAddress: destinationAddress.trim(),
      status: 'pending',
      reviewedBy: null,
      processingReference: '',
      rejectionReason: '',
      requiresAdditionalVerification: numericAmount >= 10000,
      createdAt: now,
    });

    tx.set(txRef, {
      transactionId: txRef.id,
      userId: uid,
      transactionType: 'withdrawal_reserved',
      amount: numericAmount,
      currency: 'USD',
      asset: assetConfig.symbol,
      reference: withdrawalId,
      status: 'pending',
      createdAt: now,
    });
  });

  return { withdrawalId, status: 'pending' };
});

/**
 * 4. Review Withdrawal Request (Admin)
 * Approving does NOT automatically mark as completed. Rejecting refunds reserved funds.
 */
exports.reviewWithdrawal = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { withdrawalId, decision, rejectionReason = '', adminConfirmedSensitive = false } = request.data || {};

  if (!withdrawalId || !['under_review', 'approved', 'rejected'].includes(decision)) {
    throw new HttpsError('invalid-argument', 'Invalid withdrawal review parameters.');
  }

  const wdRef = db.collection('withdrawals').doc(withdrawalId);
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(wdRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Withdrawal request not found.');
    const wd = snap.data();
    if (!['pending', 'under_review'].includes(wd.status)) {
      throw new HttpsError('failed-precondition', `Cannot review withdrawal in "${wd.status}" status.`);
    }

    if (decision === 'approved' && wd.requiresAdditionalVerification && !adminConfirmedSensitive) {
      throw new HttpsError('failed-precondition', 'Additional administrator verification confirmation is required for high-value withdrawals.');
    }

    if (decision === 'rejected' && !String(rejectionReason || '').trim()) {
      throw new HttpsError('invalid-argument', 'Rejection reason is required when rejecting a withdrawal.');
    }

    const userRef = db.collection('users').doc(wd.userId);

    tx.update(wdRef, {
      status: decision,
      reviewedBy: adminId,
      reviewedAt: now,
      rejectionReason: String(rejectionReason || '').slice(0, 500),
    });

    if (decision === 'rejected') {
      tx.update(userRef, {
        reservedBalance: FieldValue.increment(-wd.amount),
        availableBalance: FieldValue.increment(wd.amount),
      });
      const ledgerRef = db.collection('transactions').doc();
      tx.set(ledgerRef, {
        transactionId: ledgerRef.id,
        userId: wd.userId,
        transactionType: 'withdrawal_refunded',
        amount: wd.amount,
        currency: 'USD',
        asset: wd.asset,
        reference: withdrawalId,
        status: 'rejected',
        createdAt: now,
      });
    }

    await writeAuditLog(tx, {
      administratorId: adminId,
      action: `withdrawal_${decision}`,
      affectedUserId: wd.userId,
      affectedRecordId: withdrawalId,
      metadata: { amount: wd.amount, rejectionReason },
    });
  });

  return { withdrawalId, status: decision };
});

/**
 * 5. Execute / Complete Withdrawal (Admin)
 * Requires processingReference & execution confirmation.
 */
exports.completeWithdrawal = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { withdrawalId, status, processingReference, executionEvidence = '' } = request.data || {};

  if (!withdrawalId || !['processing', 'completed'].includes(status)) {
    throw new HttpsError('invalid-argument', 'Invalid completion status.');
  }
  if (!String(processingReference || '').trim()) {
    throw new HttpsError('invalid-argument', 'A verified processing or settlement reference is required.');
  }

  const wdRef = db.collection('withdrawals').doc(withdrawalId);
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(wdRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Withdrawal not found.');
    const wd = snap.data();
    if (!['approved', 'processing'].includes(wd.status)) {
      throw new HttpsError('failed-precondition', 'Withdrawal must be approved before execution.');
    }

    tx.update(wdRef, {
      status,
      processingReference: String(processingReference).trim(),
      executionEvidence: String(executionEvidence || '').slice(0, 500),
      completedBy: status === 'completed' ? adminId : null,
      completedAt: status === 'completed' ? now : null,
    });

    if (status === 'completed') {
      const userRef = db.collection('users').doc(wd.userId);
      tx.update(userRef, {
        reservedBalance: FieldValue.increment(-wd.amount),
        totalWithdrawn: FieldValue.increment(wd.amount),
      });
      const ledgerRef = db.collection('transactions').doc();
      tx.set(ledgerRef, {
        transactionId: ledgerRef.id,
        userId: wd.userId,
        transactionType: 'withdrawal_completed',
        amount: wd.amount,
        currency: 'USD',
        asset: wd.asset,
        reference: withdrawalId,
        status: 'completed',
        createdAt: now,
      });
    }

    await writeAuditLog(tx, {
      administratorId: adminId,
      action: `withdrawal_${status}`,
      affectedUserId: wd.userId,
      affectedRecordId: withdrawalId,
      metadata: { processingReference },
    });
  });

  return { withdrawalId, status };
});

/**
 * 6. Submit Investment Request (User)
 */
exports.submitInvestmentRequest = onCall(async (request) => {
  const { uid } = await assertAuthenticated(request);
  const { productId, amount, acceptedTerms } = request.data || {};

  if (!acceptedTerms) {
    throw new HttpsError('invalid-argument', 'You must review and accept the investment risk terms.');
  }
  if (!productId) {
    throw new HttpsError('invalid-argument', 'Investment product ID is required.');
  }

  const numericAmount = Number(Number(amount).toFixed(2));
  const productRef = db.collection('investmentProducts').doc(productId);
  const userRef = db.collection('users').doc(uid);
  const invRef = db.collection('investments').doc();
  const txRef = db.collection('transactions').doc();
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const pSnap = await tx.get(productRef);
    if (!pSnap.exists || pSnap.data().status !== 'active') {
      throw new HttpsError('failed-precondition', 'Investment product is unavailable.');
    }
    const product = pSnap.data();
    if (!isValidPositiveAmount(numericAmount, product.minimumAmount, product.maximumAmount)) {
      throw new HttpsError(
        'invalid-argument',
        `Investment amount must be between $${product.minimumAmount} and $${product.maximumAmount}.`
      );
    }

    const uSnap = await tx.get(userRef);
    const uData = uSnap.data();
    if ((uData.availableBalance || 0) < numericAmount) {
      throw new HttpsError('failed-precondition', 'Insufficient available balance.');
    }

    const maturityDate = new Date(Date.now() + Number(product.durationDays || 90) * 86400000).toISOString();

    tx.update(userRef, {
      availableBalance: FieldValue.increment(-numericAmount),
      activeInvestmentValue: FieldValue.increment(numericAmount),
    });

    tx.set(invRef, {
      investmentId: invRef.id,
      userId: uid,
      productId,
      productName: product.name,
      principalAmount: numericAmount,
      currency: 'USD',
      startDate: now,
      maturityDate,
      returnMethodology: product.returnMethodology,
      exposureType: product.exposureType || 'Indirect / Structured Index Simulation',
      status: 'active',
      performanceRecords: [],
      realizedReturn: 0,
      unrealizedReturn: 0,
      createdAt: now,
    });

    tx.set(txRef, {
      transactionId: txRef.id,
      userId: uid,
      transactionType: 'investment_allocation',
      amount: numericAmount,
      currency: 'USD',
      reference: invRef.id,
      status: 'completed',
      createdAt: now,
    });
  });

  return { investmentId: invRef.id, status: 'active' };
});

/**
 * 7. Admin Management Actions (Products, Performance, Users, Crypto Config, Platform Settings)
 */
exports.manageInvestmentProduct = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { productId, payload } = request.data || {};
  if (!payload || !payload.name) {
    throw new HttpsError('invalid-argument', 'Product details are required.');
  }
  const ref = productId ? db.collection('investmentProducts').doc(productId) : db.collection('investmentProducts').doc();
  const now = new Date().toISOString();
  const data = {
    productId: ref.id,
    name: String(payload.name),
    description: String(payload.description || ''),
    minimumAmount: Number(payload.minimumAmount || 500),
    maximumAmount: Number(payload.maximumAmount || 100000),
    duration: String(payload.duration || '90 Days'),
    durationDays: Number(payload.durationDays || 90),
    returnMethodology: String(payload.returnMethodology || ''),
    exposureType: String(payload.exposureType || 'Indirect Market-Linked Exposure (Non-Equity)'),
    riskDisclosure: String(payload.riskDisclosure || ''),
    status: payload.status === 'inactive' ? 'inactive' : 'active',
    updatedAt: now,
  };
  if (!productId) data.createdAt = now;
  await ref.set(data, { merge: true });
  await writeAuditLog(db, {
    administratorId: adminId,
    action: productId ? 'product_updated' : 'product_created',
    affectedRecordId: ref.id,
    metadata: { name: data.name, status: data.status },
  });
  return { productId: ref.id };
});

exports.adminManageUser = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { targetUid, accountStatus, verificationStatus, role } = request.data || {};
  if (!targetUid) throw new HttpsError('invalid-argument', 'Target user ID required.');
  if (targetUid === adminId && accountStatus === 'suspended') {
    throw new HttpsError('failed-precondition', 'Administrators cannot suspend their own account.');
  }

  const updates = {};
  if (['active', 'suspended'].includes(accountStatus)) updates.accountStatus = accountStatus;
  if (['unverified', 'pending', 'verified'].includes(verificationStatus)) updates.verificationStatus = verificationStatus;
  if (['user', 'admin'].includes(role)) {
    updates.role = role;
    await adminAuth.setCustomUserClaims(targetUid, { role });
  }

  await db.collection('users').doc(targetUid).update(updates);
  await writeAuditLog(db, {
    administratorId: adminId,
    action: 'user_updated',
    affectedUserId: targetUid,
    affectedRecordId: targetUid,
    metadata: updates,
  });
  return { targetUid, updates };
});

exports.updateCryptoAsset = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { assetId, payload } = request.data || {};
  const ref = assetId ? db.collection('cryptoSettings').doc(assetId) : db.collection('cryptoSettings').doc();
  const data = {
    assetId: ref.id,
    symbol: String(payload.symbol || '').toUpperCase(),
    name: String(payload.name || ''),
    network: String(payload.network || ''),
    walletAddress: String(payload.walletAddress || ''),
    instructions: String(payload.instructions || ''),
    enabled: Boolean(payload.enabled),
    updatedAt: new Date().toISOString(),
  };
  await ref.set(data, { merge: true });
  await writeAuditLog(db, {
    administratorId: adminId,
    action: 'crypto_config_updated',
    affectedRecordId: ref.id,
    metadata: { symbol: data.symbol, network: data.network, enabled: data.enabled },
  });
  return { assetId: ref.id };
});

const MARKET_RANGE_INTERVAL = {
  '1d': '5m',
  '5d': '15m',
  '1mo': '1d',
  '3mo': '1d',
  '6mo': '1d',
  '1y': '1d',
};

function formatMarketPointLabel(tsSeconds, range) {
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

async function fetchLiveTslaFromUpstream(requestedRange) {
  const range = Object.prototype.hasOwnProperty.call(MARKET_RANGE_INTERVAL, requestedRange)
    ? requestedRange
    : '1d';
  const interval = MARKET_RANGE_INTERVAL[range];
  const upstream = `https://query1.finance.yahoo.com/v8/finance/chart/TSLA?range=${range}&interval=${interval}&includePrePost=false`;
  const response = await fetch(upstream, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VoltEdgeCapital/1.0)' },
  });
  if (!response.ok) {
    return { status: 'unavailable', error: `Upstream market feed returned HTTP ${response.status}` };
  }
  const json = await response.json();
  const result = json?.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta || typeof meta.regularMarketPrice !== 'number') {
    return { status: 'unavailable', error: 'Upstream response lacked TSLA price data.' };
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
        date: formatMarketPointLabel(timestamps[i], range),
        timestamp: timestamps[i] * 1000,
        close: Number(closes[i].toFixed(2)),
        high: typeof highs[i] === 'number' ? Number(highs[i].toFixed(2)) : null,
        low: typeof lows[i] === 'number' ? Number(lows[i].toFixed(2)) : null,
        volume: typeof volumes[i] === 'number' ? volumes[i] : null,
      });
    }
  }

  const price = Number(meta.regularMarketPrice.toFixed(2));
  const prevCloseRaw = meta.chartPreviousClose ?? meta.previousClose;
  const prevClose = typeof prevCloseRaw === 'number' ? Number(prevCloseRaw.toFixed(2)) : null;
  const change = prevClose !== null ? Number((price - prevClose).toFixed(2)) : 0;
  const percentageChange = prevClose && prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

  const payload = {
    symbol: 'TSLA',
    name: meta.longName || meta.shortName || 'Tesla, Inc.',
    exchange: meta.fullExchangeName || meta.exchangeName || 'NASDAQ',
    currency: meta.currency || 'USD',
    price,
    previousClose: prevClose,
    change,
    percentageChange,
    dayHigh: typeof meta.regularMarketDayHigh === 'number' ? Number(meta.regularMarketDayHigh.toFixed(2)) : null,
    dayLow: typeof meta.regularMarketDayLow === 'number' ? Number(meta.regularMarketDayLow.toFixed(2)) : null,
    volume: meta.regularMarketVolume ?? null,
    marketStatus: meta.marketState || 'NASDAQ Market Feed',
    timestamp: meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : new Date().toISOString(),
    source: 'Yahoo Finance Live Chart Feed',
    range,
    interval,
    history,
  };

  await db.collection('marketData').doc('TSLA').set(payload);
  return { status: 'available', data: payload };
}

/**
 * 8. Sync Tesla (TSLA) Market Data via upstream API
 * Never fabricates live market data.
 */
exports.syncTeslaMarketData = onCall(async (request) => {
  try {
    return await fetchLiveTslaFromUpstream(request.data?.range || '1d');
  } catch (err) {
    return { status: 'error', error: err?.message || 'Market sync failed.' };
  }
});

exports.apiMarketTsla = onRequest({ cors: true }, async (req, res) => {
  try {
    const result = await fetchLiveTslaFromUpstream(String(req.query?.range || '1d'));
    res.set('Cache-Control', 'no-store');
    res.status(result.status === 'available' ? 200 : 503).json(result);
  } catch (err) {
    res.status(503).json({ status: 'error', error: err?.message || 'Market sync failed.' });
  }
});

/**
 * 9. Submit Support Ticket (Public Contact or Authenticated User)
 */
exports.submitSupportTicket = onCall(async (request) => {
  const { name, email, subject, message } = request.data || {};
  if (!subject || !message || !email) {
    throw new HttpsError('invalid-argument', 'Email, subject, and message are required.');
  }
  const ref = db.collection('supportTickets').doc();
  const now = new Date().toISOString();
  await ref.set({
    ticketId: ref.id,
    userId: request.auth?.uid || null,
    name: String(name || 'Visitor').slice(0, 120),
    email: String(email).trim().slice(0, 150),
    subject: String(subject).trim().slice(0, 200),
    message: String(message).trim().slice(0, 2000),
    status: 'open',
    createdAt: now,
  });
  return { ticketId: ref.id, status: 'open' };
});

/**
 * 10. Update Investment Performance & Maturity (Admin)
 */
exports.updateInvestmentRecord = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { investmentId, status, performanceDelta = 0, note = '' } = request.data || {};
  if (!investmentId) throw new HttpsError('invalid-argument', 'Investment ID is required.');

  const invRef = db.collection('investments').doc(investmentId);
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(invRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Investment not found.');
    const inv = snap.data();
    const userRef = db.collection('users').doc(inv.userId);
    const delta = Number(performanceDelta) || 0;

    let updatedUnrealized = inv.unrealizedReturn || 0;
    const updates = {};

    if (delta !== 0) {
      updatedUnrealized = Number((updatedUnrealized + delta).toFixed(2));
      updates.unrealizedReturn = updatedUnrealized;
      updates.performanceRecords = FieldValue.arrayUnion({
        date: now,
        deltaAmount: delta,
        note: String(note || 'Admin-verified mark-to-market adjustment').slice(0, 300),
      });
      tx.update(userRef, { unrealizedPerformance: FieldValue.increment(delta) });
    }

    if (['active', 'matured', 'closed', 'cancelled'].includes(status) && status !== inv.status) {
      updates.status = status;
      if (inv.status === 'active' && (status === 'matured' || status === 'closed')) {
        const payout = Math.max(0, Number((inv.principalAmount + updatedUnrealized).toFixed(2)));
        updates.realizedReturn = updatedUnrealized;
        updates.unrealizedReturn = 0;
        tx.update(userRef, {
          activeInvestmentValue: FieldValue.increment(-inv.principalAmount),
          availableBalance: FieldValue.increment(payout),
          realizedPerformance: FieldValue.increment(updatedUnrealized),
          unrealizedPerformance: FieldValue.increment(-updatedUnrealized),
        });
        const ledgerRef = db.collection('transactions').doc();
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: inv.userId,
          transactionType: 'investment_settled',
          amount: payout,
          currency: 'USD',
          asset: 'USD',
          reference: investmentId,
          status: 'completed',
          createdAt: now,
        });
      }
    }

    if (Object.keys(updates).length > 0) {
      tx.update(invRef, updates);
    }

    await writeAuditLog(tx, {
      administratorId: adminId,
      action: 'investment_updated',
      affectedUserId: inv.userId,
      affectedRecordId: investmentId,
      metadata: { status: updates.status || inv.status, delta, note },
    });
  });

  return { investmentId, status };
});

/**
 * 11. Update Platform Configuration (Admin)
 */
exports.updatePlatformConfig = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const updates = request.data || {};
  const allowed = {
    supportEmail: String(updates.supportEmail || '').slice(0, 150),
    supportHours: String(updates.supportHours || '').slice(0, 100),
    marketSource: String(updates.marketSource || '').slice(0, 120),
    marketSyncIntervalMinutes: Number(updates.marketSyncIntervalMinutes || 5),
    updatedAt: new Date().toISOString(),
  };
  await db.collection('platformConfig').doc('general').set(allowed, { merge: true });
  await writeAuditLog(db, {
    administratorId: adminId,
    action: 'platform_config_updated',
    metadata: allowed,
  });
  return allowed;
});

/**
 * 12. Resolve Support Ticket (Admin)
 */
exports.resolveSupportTicket = onCall(async (request) => {
  const { uid: adminId } = await assertAdmin(request);
  const { ticketId, status = 'resolved' } = request.data || {};
  if (!ticketId || !['open', 'resolved'].includes(status)) {
    throw new HttpsError('invalid-argument', 'Valid ticketId and status required.');
  }
  await db.collection('supportTickets').doc(ticketId).update({ status });
  await writeAuditLog(db, {
    administratorId: adminId,
    action: 'support_ticket_updated',
    affectedRecordId: ticketId,
    metadata: { status },
  });
  return { ticketId, status };
});
