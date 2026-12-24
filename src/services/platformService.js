import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  increment,
  arrayUnion,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage, isFirebaseConfigured } from '../lib/firebase';
import { STARTER_INVESTMENT_PRODUCTS, STARTER_CRYPTO_ASSETS } from '../config/catalogDefaults';
import {
  isValidEmail,
  validatePassword,
  isValidPositiveAmount,
  normalizeTxHash,
  isValidTxHash,
  isValidCryptoAddress,
  validateProofFile,
} from './validation';

function sortByDateDesc(items, field = 'createdAt') {
  return [...items].sort((a, b) => new Date(b?.[field] || 0) - new Date(a?.[field] || 0));
}

function assertFirebaseReady() {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error(
      'Firebase is not configured. Add VITE_FIREBASE_* variables in .env or Vercel Project Settings.'
    );
  }
}

async function fetchCollection(colName, constraints = []) {
  assertFirebaseReady();
  const q = query(collection(db, colName), ...constraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function assertCurrentUserProfile() {
  assertFirebaseReady();
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Authentication required.');
  const snap = await getDoc(doc(db, 'users', fbUser.uid));
  if (!snap.exists()) throw new Error('User profile not found.');
  const profile = snap.data();
  if (profile.accountStatus === 'suspended') {
    throw new Error('This account has been suspended by an administrator.');
  }
  return { uid: fbUser.uid, fbUser, profile };
}

async function assertAdminProfile() {
  const ctx = await assertCurrentUserProfile();
  if (ctx.profile.role !== 'admin') {
    throw new Error('Permission denied: Administrator privileges required.');
  }
  return ctx;
}

async function sendNotificationEmail({ to, subject, text }) {
  if (!to || typeof fetch !== 'function') return;
  try {
    await fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, text }),
    });
  } catch {
    // Non-blocking email notification
  }
}

const DEFAULT_PUBLIC_CONFIG = {
  supportEmail: 'support@voltedgecapital.com',
  supportHours: 'Mon–Fri, 08:00–18:00 UTC',
  whatsappNumber: '',
  liveOperationsEnabled: import.meta.env.VITE_LIVE_OPERATIONS_ENABLED === 'true',
  marketSource: 'Yahoo Finance Live Chart Feed',
  marketSyncIntervalMinutes: 1,
};

const BUILTIN_WITHDRAWAL_METHODS = {
  btc_mainnet: { symbol: 'BTC', network: 'BTC (Bitcoin Mainnet)' },
  usdt_trc20: { symbol: 'USDT', network: 'TRON (TRC20)' },
};

export const platformService = {
  subscribeAuth(callback) {
    if (!isFirebaseConfigured || !auth || !db) {
      callback(null);
      return () => {};
    }
    let unsubProfile = null;
    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (!fbUser) {
        callback(null);
        return;
      }
      unsubProfile = onSnapshot(
        doc(db, 'users', fbUser.uid),
        (snap) => {
          const profile = snap.exists() ? snap.data() : null;
          callback(
            profile
              ? { ...profile, emailVerified: fbUser.emailVerified }
              : {
                  uid: fbUser.uid,
                  email: fbUser.email,
                  emailVerified: fbUser.emailVerified,
                  role: 'user',
                }
          );
        },
        () => callback(null)
      );
    });
    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  },

  async register({ fullName, email, phone, country, password, acceptedTerms }) {
    assertFirebaseReady();
    if (!fullName?.trim()) throw new Error('Full name is required.');
    if (!isValidEmail(email)) throw new Error('Valid email address is required.');
    const pw = validatePassword(password);
    if (!pw.valid) throw new Error(pw.errors[0]);
    if (!acceptedTerms) throw new Error('You must accept the terms and risk disclosures.');

    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      if (err?.code === 'auth/weak-password') {
        throw new Error(
          'Firebase Authentication requires passwords to be at least 6 characters long.'
        );
      }
      throw err;
    }
    const profile = {
      uid: cred.user.uid,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: (phone || '').trim(),
      country: country || 'United States',
      role: 'user',
      accountStatus: 'active',
      verificationStatus: 'unverified',
      availableBalance: 0,
      reservedBalance: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      activeInvestmentValue: 0,
      realizedPerformance: 0,
      unrealizedPerformance: 0,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'users', cred.user.uid), profile);
    return { ...profile, emailVerified: cred.user.emailVerified };
  },

  async login({ email, password, requireAdmin = false }) {
    assertFirebaseReady();
    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      if (err?.code === 'auth/invalid-credential' || err?.code === 'auth/wrong-password' || err?.code === 'auth/user-not-found') {
        throw new Error('Invalid email or password.');
      }
      if (err?.code === 'auth/too-many-requests') {
        throw new Error('Too many failed attempts. Please try again later or reset your password.');
      }
      throw err;
    }
    const snap = await getDoc(doc(db, 'users', cred.user.uid));
    const profile = snap.exists() ? snap.data() : { uid: cred.user.uid, role: 'user' };
    if (profile.accountStatus === 'suspended') {
      await signOut(auth);
      throw new Error('This account has been suspended by an administrator.');
    }
    if (requireAdmin && profile.role !== 'admin') {
      await signOut(auth);
      throw new Error('Access denied: Administrator privileges are required for this portal.');
    }
    return { ...profile, emailVerified: cred.user.emailVerified };
  },

  async logout() {
    if (!auth) return;
    await signOut(auth);
  },

  async resendVerificationEmail() {
    assertFirebaseReady();
    if (!auth.currentUser) throw new Error('No signed-in user.');
    await sendEmailVerification(auth.currentUser);
    return { sent: true };
  },

  async refreshCurrentUser() {
    assertFirebaseReady();
    if (!auth.currentUser) return null;
    await auth.currentUser.reload();
    const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
    const profile = snap.exists() ? snap.data() : null;
    return profile ? { ...profile, emailVerified: auth.currentUser.emailVerified } : null;
  },

  async requestPasswordReset(email) {
    assertFirebaseReady();
    if (!isValidEmail(email)) throw new Error('Please enter a valid email address.');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { sent: true };
    } catch (err) {
      if (err?.code === 'auth/user-not-found') {
        return { sent: true };
      }
      if (err?.code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      if (err?.code === 'auth/too-many-requests') {
        throw new Error('Too many reset requests. Please wait a few minutes before trying again.');
      }
      if (err?.code === 'auth/network-request-failed') {
        throw new Error('Network error while contacting authentication server.');
      }
      if (err?.code === 'auth/unauthorized-continue-uri' || err?.code === 'auth/invalid-continue-uri') {
        throw new Error('Domain is not authorized in Firebase Authentication settings.');
      }
      throw new Error(err?.message || 'Unable to send password reset email.');
    }
  },

  async verifyResetCode(oobCode) {
    assertFirebaseReady();
    if (!oobCode) throw new Error('Missing password reset code.');
    try {
      return await verifyPasswordResetCode(auth, oobCode);
    } catch (err) {
      if (err?.code === 'auth/expired-action-code') {
        throw new Error('This password reset link has expired. Please request a new one.');
      }
      if (err?.code === 'auth/invalid-action-code') {
        throw new Error('This password reset link is invalid or has already been used.');
      }
      throw new Error(err?.message || 'Unable to validate password reset link.');
    }
  },

  async confirmPasswordResetCode(oobCode, newPassword) {
    assertFirebaseReady();
    const pw = validatePassword(newPassword);
    if (!pw.valid) throw new Error(pw.errors[0]);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      return { updated: true };
    } catch (err) {
      if (err?.code === 'auth/weak-password') {
        throw new Error('Firebase Authentication requires passwords to be at least 6 characters long.');
      }
      if (err?.code === 'auth/expired-action-code') {
        throw new Error('This password reset link has expired. Please request a new one.');
      }
      if (err?.code === 'auth/invalid-action-code') {
        throw new Error('This password reset link is invalid or has already been used.');
      }
      throw new Error(err?.message || 'Unable to update password.');
    }
  },

  async changeOwnPassword({ currentPassword, newPassword }) {
    const { fbUser } = await assertCurrentUserProfile();
    if (!fbUser.email) throw new Error('Account email missing.');
    const pw = validatePassword(newPassword);
    if (!pw.valid) throw new Error(pw.errors[0]);
    try {
      const credential = EmailAuthProvider.credential(fbUser.email, currentPassword);
      await reauthenticateWithCredential(fbUser, credential);
      await updatePassword(fbUser, newPassword);
      return { updated: true };
    } catch (err) {
      if (err?.code === 'auth/invalid-credential' || err?.code === 'auth/wrong-password') {
        throw new Error('Current password is incorrect.');
      }
      if (err?.code === 'auth/weak-password') {
        throw new Error('Firebase Authentication requires passwords to be at least 6 characters long.');
      }
      throw err;
    }
  },

  async updateOwnProfile({ fullName, phone, country }) {
    const { uid } = await assertCurrentUserProfile();
    await updateDoc(doc(db, 'users', uid), {
      fullName: fullName.trim(),
      phone: (phone || '').trim(),
      country: country || 'United States',
    });
    return this.refreshCurrentUser();
  },

  subscribePublicConfig(callback) {
    if (!isFirebaseConfigured || !db) {
      callback(DEFAULT_PUBLIC_CONFIG);
      return () => {};
    }
    return onSnapshot(
      doc(db, 'platformConfig', 'general'),
      (snap) => {
        callback(snap.exists() ? { ...DEFAULT_PUBLIC_CONFIG, ...snap.data() } : DEFAULT_PUBLIC_CONFIG);
      },
      () => callback(DEFAULT_PUBLIC_CONFIG)
    );
  },

  subscribeInvestmentProducts(callback, { includeInactive = false } = {}) {
    if (!isFirebaseConfigured || !db) {
      callback(STARTER_INVESTMENT_PRODUCTS.map((p) => ({ ...p, isCatalogPreview: true })));
      return () => {};
    }
    const q = includeInactive
      ? query(collection(db, 'investmentProducts'))
      : query(collection(db, 'investmentProducts'), where('status', '==', 'active'));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (!includeInactive && items.length === 0) {
          callback(STARTER_INVESTMENT_PRODUCTS.map((p) => ({ ...p, isCatalogPreview: true })));
          return;
        }
        callback(items);
      },
      () => {
        callback(
          includeInactive
            ? []
            : STARTER_INVESTMENT_PRODUCTS.map((p) => ({ ...p, isCatalogPreview: true }))
        );
      }
    );
  },

  subscribeCryptoAssets(callback, { includeDisabled = false } = {}) {
    if (!isFirebaseConfigured || !db) {
      callback([]);
      return () => {};
    }
    const q = includeDisabled
      ? query(collection(db, 'cryptoSettings'))
      : query(collection(db, 'cryptoSettings'), where('enabled', '==', true));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a) => String(a.symbol || '').toUpperCase() !== 'ETH');
        callback(items);
      },
      () => callback([])
    );
  },

  subscribeUserDashboard(callback) {
    if (!isFirebaseConfigured || !db || !auth) {
      return () => {};
    }
    let childUnsubs = [];
    const cleanupChildren = () => {
      childUnsubs.forEach((u) => u());
      childUnsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      cleanupChildren();
      if (!fbUser?.uid) return;
      const uid = fbUser.uid;
      const state = {
        profile: {},
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        manualTransactions: [],
        supportTickets: [],
        error: null,
      };
      const emit = () => callback({ ...state });
      const onErr = (err) => {
        state.error = err?.message || 'Unable to sync dashboard records.';
        emit();
      };

      childUnsubs = [
        onSnapshot(
          doc(db, 'users', uid),
          (snap) => {
            state.profile = snap.exists()
              ? { ...snap.data(), emailVerified: fbUser.emailVerified }
              : {};
            emit();
          },
          onErr
        ),
        onSnapshot(
          query(collection(db, 'investments'), where('userId', '==', uid)),
          (snap) => {
            state.investments = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            emit();
          },
          onErr
        ),
        onSnapshot(
          query(collection(db, 'deposits'), where('userId', '==', uid)),
          (snap) => {
            state.deposits = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            emit();
          },
          onErr
        ),
        onSnapshot(
          query(collection(db, 'withdrawals'), where('userId', '==', uid)),
          (snap) => {
            state.withdrawals = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            emit();
          },
          onErr
        ),
        onSnapshot(
          query(collection(db, 'transactions'), where('userId', '==', uid)),
          (snap) => {
            state.transactions = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            emit();
          },
          onErr
        ),
        onSnapshot(
          query(collection(db, 'manualTransactions'), where('userId', '==', uid)),
          (snap) => {
            state.manualTransactions = sortByDateDesc(
              snap.docs.map((d) => ({ id: d.id, ...d.data() })),
              'transactionDate'
            );
            emit();
          },
          onErr
        ),
        onSnapshot(
          query(collection(db, 'supportTickets'), where('userId', '==', uid)),
          (snap) => {
            state.supportTickets = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            emit();
          },
          onErr
        ),
      ];
    });

    return () => {
      cleanupChildren();
      unsubAuth();
    };
  },

  subscribeAdminDashboard(callback) {
    if (!isFirebaseConfigured || !db) {
      return () => {};
    }
    const state = {
      users: [],
      investmentProducts: [],
      investments: [],
      deposits: [],
      withdrawals: [],
      transactions: [],
      manualTransactions: [],
      cryptoSettings: [],
      auditLogs: [],
      supportTickets: [],
      platformConfig: DEFAULT_PUBLIC_CONFIG,
      error: null,
    };
    const emit = () => callback({ ...state });
    const onErr = (err) => {
      state.error = err?.message || 'Unable to sync administrator records.';
      emit();
    };
    const unsubs = [
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          state.users = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'investmentProducts'),
        (snap) => {
          state.investmentProducts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'investments'),
        (snap) => {
          state.investments = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'deposits'),
        (snap) => {
          state.deposits = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'withdrawals'),
        (snap) => {
          state.withdrawals = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'transactions'),
        (snap) => {
          state.transactions = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'manualTransactions'),
        (snap) => {
          state.manualTransactions = sortByDateDesc(
            snap.docs.map((d) => ({ id: d.id, ...d.data() })),
            'transactionDate'
          );
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'cryptoSettings'),
        (snap) => {
          state.cryptoSettings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'auditLogs'),
        (snap) => {
          state.auditLogs = sortByDateDesc(
            snap.docs.map((d) => ({ id: d.id, ...d.data() })),
            'timestamp'
          );
          emit();
        },
        onErr
      ),
      onSnapshot(
        collection(db, 'supportTickets'),
        (snap) => {
          state.supportTickets = sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          emit();
        },
        onErr
      ),
      onSnapshot(
        doc(db, 'platformConfig', 'general'),
        (snap) => {
          state.platformConfig = snap.exists()
            ? { ...DEFAULT_PUBLIC_CONFIG, ...snap.data() }
            : DEFAULT_PUBLIC_CONFIG;
          emit();
        },
        onErr
      ),
    ];
    return () => unsubs.forEach((u) => u());
  },

  async getPublicConfig() {
    if (!isFirebaseConfigured || !db) return DEFAULT_PUBLIC_CONFIG;
    const snap = await getDoc(doc(db, 'platformConfig', 'general'));
    return snap.exists() ? { ...DEFAULT_PUBLIC_CONFIG, ...snap.data() } : DEFAULT_PUBLIC_CONFIG;
  },

  async getInvestmentProducts({ includeInactive = false } = {}) {
    if (!isFirebaseConfigured || !db) return [];
    if (includeInactive) return fetchCollection('investmentProducts');
    return fetchCollection('investmentProducts', [where('status', '==', 'active')]);
  },

  async getCryptoAssets({ includeDisabled = false } = {}) {
    if (!isFirebaseConfigured || !db) return [];
    if (includeDisabled) return fetchCollection('cryptoSettings');
    return fetchCollection('cryptoSettings', [where('enabled', '==', true)]);
  },

  async uploadDepositProof(file, userId) {
    assertFirebaseReady();
    const check = validateProofFile(file);
    if (!check.valid) throw new Error(check.error);
    if (!file) return null;

    try {
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const storageRef = ref(storage, `depositProofs/${userId}/${safeName}`);
      await uploadBytes(storageRef, file, { contentType: file.type });
      return await getDownloadURL(storageRef);
    } catch {
      throw new Error(
        'Receipt upload storage is not enabled on this Firebase project. You may leave the file empty and submit with your transaction hash.'
      );
    }
  },

  async submitDepositRequest({ assetId, amount, transactionHash, proofUrl = null, notes = '' }) {
    const { uid, profile } = await assertCurrentUserProfile();
    if (!assetId) throw new Error('Select a cryptocurrency deposit method.');
    if (!isValidPositiveAmount(amount, 10, 5000000)) {
      throw new Error('Deposit amount must be between $10 and $5,000,000.');
    }
    if (!isValidTxHash(transactionHash)) {
      throw new Error('Enter a valid blockchain transaction hash (16–128 hex characters).');
    }

    const assetSnap = await getDoc(doc(db, 'cryptoSettings', assetId));
    if (!assetSnap.exists() || !assetSnap.data().enabled) {
      throw new Error('Selected cryptocurrency method is currently unavailable.');
    }
    const assetConfig = assetSnap.data();
    const normalizedHash = normalizeTxHash(transactionHash);
    const numericAmount = Number(Number(amount).toFixed(2));
    const depositRef = doc(collection(db, 'deposits'));
    const hashRef = doc(db, 'depositHashes', normalizedHash);
    const txRef = doc(collection(db, 'transactions'));
    const now = new Date().toISOString();

    await runTransaction(db, async (tx) => {
      const existingHash = await tx.get(hashRef);
      if (existingHash.exists()) {
        throw new Error('Duplicate transaction hash detected. Each transaction hash may only be submitted once.');
      }

      tx.set(hashRef, {
        depositId: depositRef.id,
        userId: uid,
        createdAt: now,
      });

      tx.set(depositRef, {
        depositId: depositRef.id,
        userId: uid,
        userEmail: profile.email,
        asset: assetConfig.symbol,
        assetId,
        network: assetConfig.network,
        destinationAddress: assetConfig.walletAddress,
        amount: numericAmount,
        transactionHash: transactionHash.trim(),
        normalizedHash,
        proofUrl,
        userNotes: String(notes || '').slice(0, 500),
        status: 'pending',
        reviewedBy: null,
        reviewedAt: null,
        verificationNotes: '',
        createdAt: now,
      });

      tx.set(txRef, {
        transactionId: txRef.id,
        userId: uid,
        transactionType: 'deposit_request',
        amount: numericAmount,
        currency: 'USD',
        asset: assetConfig.symbol,
        reference: depositRef.id,
        status: 'pending',
        createdAt: now,
      });
    });

    await sendNotificationEmail({
      to: profile.email,
      subject: `Deposit Request Received (${depositRef.id})`,
      text: `Your deposit request for $${numericAmount.toFixed(2)} via ${assetConfig.symbol} (${assetConfig.network}) has been received and is pending manual administrator verification.`,
    });

    return { depositId: depositRef.id, status: 'pending' };
  },

  async submitWithdrawalRequest({ assetId, amount, destinationAddress, idempotencyKey }) {
    const { uid, profile } = await assertCurrentUserProfile();
    if (!assetId || !isValidPositiveAmount(amount, 20, 5000000)) {
      throw new Error('Withdrawal amount must be between $20 and $5,000,000.');
    }

    let assetConfig = BUILTIN_WITHDRAWAL_METHODS[assetId] || null;
    const assetSnap = await getDoc(doc(db, 'cryptoSettings', assetId));
    if (assetSnap.exists()) {
      if (!assetSnap.data().enabled && !assetConfig) {
        throw new Error('Selected withdrawal method is currently disabled.');
      }
      if (assetSnap.data().enabled) {
        assetConfig = assetSnap.data();
      }
    }
    if (!assetConfig) {
      throw new Error('Please select a valid payout method.');
    }

    if (!isValidCryptoAddress(destinationAddress, assetConfig.symbol)) {
      throw new Error(`Invalid ${assetConfig.symbol} destination wallet address format.`);
    }

    const numericAmount = Number(Number(amount).toFixed(2));
    const wdId = idempotencyKey
      ? `wd_${uid}_${String(idempotencyKey).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}`
      : doc(collection(db, 'withdrawals')).id;
    const wdRef = doc(db, 'withdrawals', wdId);
    const userRef = doc(db, 'users', uid);
    const txRef = doc(collection(db, 'transactions'));
    const now = new Date().toISOString();

    await runTransaction(db, async (tx) => {
      const uSnap = await tx.get(userRef);
      if (!uSnap.exists()) {
        throw new Error('User profile not found.');
      }
      const uData = uSnap.data();
      if ((uData.availableBalance || 0) < numericAmount) {
        throw new Error('Insufficient available balance for this withdrawal.');
      }

      const nextAvailable = Number((uData.availableBalance - numericAmount).toFixed(2));
      const nextReserved = Number(((uData.reservedBalance || 0) + numericAmount).toFixed(2));

      tx.update(userRef, {
        availableBalance: nextAvailable,
        reservedBalance: nextReserved,
      });

      tx.set(wdRef, {
        withdrawalId: wdId,
        userId: uid,
        userEmail: profile.email,
        asset: assetConfig.symbol,
        assetId,
        network: assetConfig.network,
        amount: numericAmount,
        destinationAddress: destinationAddress.trim(),
        status: 'pending',
        reviewedBy: null,
        reviewedAt: null,
        processingReference: '',
        executionEvidence: '',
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
        reference: wdId,
        status: 'pending',
        createdAt: now,
      });
    });

    await sendNotificationEmail({
      to: profile.email,
      subject: `Withdrawal Request Logged (${wdId})`,
      text: `Your withdrawal request for $${numericAmount.toFixed(2)} (${assetConfig.symbol}) has been received and funds have been reserved pending review.`,
    });

    return { withdrawalId: wdId, status: 'pending' };
  },

  async submitInvestmentRequest({ productId, amount, acceptedTerms, entryBenchmarkPrice = null }) {
    const { uid } = await assertCurrentUserProfile();
    if (!acceptedTerms) throw new Error('You must accept the investment risk terms and methodology.');
    if (!productId) throw new Error('Investment product ID is required.');

    const numericAmount = Number(Number(amount).toFixed(2));
    const entryPrice =
      typeof entryBenchmarkPrice === 'number' && Number.isFinite(entryBenchmarkPrice) && entryBenchmarkPrice > 0
        ? Number(entryBenchmarkPrice.toFixed(2))
        : null;
    const productRef = doc(db, 'investmentProducts', productId);
    const userRef = doc(db, 'users', uid);
    const invRef = doc(collection(db, 'investments'));
    const txRef = doc(collection(db, 'transactions'));
    const now = new Date().toISOString();

    await runTransaction(db, async (tx) => {
      const pSnap = await tx.get(productRef);
      if (!pSnap.exists() || pSnap.data().status !== 'active') {
        throw new Error('Selected investment product is unavailable.');
      }
      const product = pSnap.data();
      if (!isValidPositiveAmount(numericAmount, product.minimumAmount, product.maximumAmount)) {
        throw new Error(
          `Investment amount must be between $${product.minimumAmount} and $${product.maximumAmount}.`
        );
      }

      const uSnap = await tx.get(userRef);
      const uData = uSnap.data();
      if ((uData.availableBalance || 0) < numericAmount) {
        throw new Error('Insufficient available balance. Please fund your account first.');
      }

      const maturityDate = new Date(
        Date.now() + Number(product.durationDays || 90) * 86400000
      ).toISOString();

      tx.update(userRef, {
        availableBalance: Number((uData.availableBalance - numericAmount).toFixed(2)),
        activeInvestmentValue: Number(((uData.activeInvestmentValue || 0) + numericAmount).toFixed(2)),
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
        participationRate: Number(product.participationRate ?? 1.0),
        entryBenchmarkPrice: entryPrice,
        returnMethodology: product.returnMethodology,
        exposureType: product.exposureType || 'Indirect Market-Linked Exposure (Non-Equity)',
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
        asset: 'USD',
        reference: invRef.id,
        status: 'completed',
        createdAt: now,
      });
    });

    return { investmentId: invRef.id, status: 'active' };
  },

  async submitSupportTicket({ name, email, subject, message }) {
    assertFirebaseReady();
    if (!isValidEmail(email)) throw new Error('Please provide a valid email address.');
    if (!subject?.trim() || !message?.trim()) throw new Error('Subject and message are required.');

    const ticketRef = doc(collection(db, 'supportTickets'));
    const now = new Date().toISOString();
    const ticket = {
      ticketId: ticketRef.id,
      userId: auth.currentUser?.uid || null,
      name: String(name || 'Visitor').trim().slice(0, 120),
      email: String(email).trim().slice(0, 150),
      subject: String(subject).trim().slice(0, 200),
      message: String(message).trim().slice(0, 2000),
      status: 'open',
      createdAt: now,
    };
    await setDoc(ticketRef, ticket);
    return ticket;
  },

  // Admin Operations
  async adminReviewDeposit({ depositId, decision, verificationNotes = '', checklist = {} }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!depositId || !['under_review', 'approved', 'rejected'].includes(decision)) {
      throw new Error('Invalid deposit review decision.');
    }
    if (decision === 'approved') {
      const checks = ['networkVerified', 'amountVerified', 'addressVerified', 'confirmationsVerified'];
      if (checks.some((k) => checklist[k] !== true)) {
        throw new Error('Confirm all 4 independent verification checks before approving.');
      }
    }

    const depositRef = doc(db, 'deposits', depositId);
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();
    let depositorEmail = '';
    let depositAmount = 0;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(depositRef);
      if (!snap.exists()) throw new Error('Deposit request not found.');
      const dep = snap.data();
      if (!['pending', 'under_review'].includes(dep.status)) {
        throw new Error(`Deposit already finalized as "${dep.status}".`);
      }

      const userRef = doc(db, 'users', dep.userId);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('Depositor profile missing.');

      depositorEmail = dep.userEmail || userSnap.data().email;
      depositAmount = dep.amount;

      tx.update(depositRef, {
        status: decision,
        reviewedBy: adminId,
        reviewedAt: now,
        verificationNotes: String(verificationNotes || '').slice(0, 1000),
        verificationChecklist: checklist,
      });

      if (decision === 'approved') {
        tx.update(userRef, {
          availableBalance: increment(dep.amount),
          totalDeposited: increment(dep.amount),
        });
        const ledgerRef = doc(collection(db, 'transactions'));
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: dep.userId,
          transactionType: 'deposit_credited',
          amount: dep.amount,
          currency: 'USD',
          asset: dep.asset,
          reference: depositId,
          status: 'completed',
          createdAt: now,
        });
      } else if (decision === 'rejected') {
        const ledgerRef = doc(collection(db, 'transactions'));
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: dep.userId,
          transactionType: 'deposit_rejected',
          amount: dep.amount,
          currency: 'USD',
          asset: dep.asset,
          reference: depositId,
          status: 'rejected',
          createdAt: now,
        });
      }

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: `deposit_${decision}`,
        affectedUserId: dep.userId,
        affectedRecordId: depositId,
        metadata: { amount: dep.amount, verificationNotes },
        timestamp: now,
      });
    });

    if (decision === 'approved' || decision === 'rejected') {
      await sendNotificationEmail({
        to: depositorEmail,
        subject: `Deposit ${decision === 'approved' ? 'Approved' : 'Rejected'} (${depositId})`,
        text: `Your deposit request (${depositId}) for $${Number(depositAmount).toFixed(2)} has been ${decision}. ${verificationNotes ? `Notes: ${verificationNotes}` : ''}`,
      });
    }

    return { depositId, status: decision };
  },

  async adminReviewWithdrawal({ withdrawalId, decision, rejectionReason = '', adminConfirmedSensitive = false }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!withdrawalId || !['under_review', 'approved', 'rejected'].includes(decision)) {
      throw new Error('Invalid withdrawal review decision.');
    }

    const wdRef = doc(db, 'withdrawals', withdrawalId);
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(wdRef);
      if (!snap.exists()) throw new Error('Withdrawal request not found.');
      const wd = snap.data();
      if (!['pending', 'under_review'].includes(wd.status)) {
        throw new Error(`Cannot review withdrawal in "${wd.status}" status.`);
      }
      if (decision === 'approved' && wd.requiresAdditionalVerification && !adminConfirmedSensitive) {
        throw new Error('Confirm additional verification for withdrawals >= $10,000.');
      }
      if (decision === 'rejected' && !String(rejectionReason || '').trim()) {
        throw new Error('Rejection reason is required.');
      }

      const userRef = doc(db, 'users', wd.userId);
      const userSnap = decision === 'rejected' ? await tx.get(userRef) : null;
      tx.update(wdRef, {
        status: decision,
        reviewedBy: adminId,
        reviewedAt: now,
        rejectionReason: String(rejectionReason || '').slice(0, 500),
      });

      if (decision === 'rejected') {
        if (!userSnap?.exists()) throw new Error('Investor profile not found.');
        const uData = userSnap.data();
        const nextReserved = Number((Math.max(0, (Number(uData.reservedBalance) || 0) - wd.amount)).toFixed(2));
        const nextAvailable = Number(((Number(uData.availableBalance) || 0) + wd.amount).toFixed(2));
        tx.update(userRef, {
          reservedBalance: nextReserved,
          availableBalance: nextAvailable,
        });
        const ledgerRef = doc(collection(db, 'transactions'));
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

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: `withdrawal_${decision}`,
        affectedUserId: wd.userId,
        affectedRecordId: withdrawalId,
        metadata: { amount: wd.amount, rejectionReason },
        timestamp: now,
      });
    });

    return { withdrawalId, status: decision };
  },

  async adminCompleteWithdrawal({ withdrawalId, status, processingReference, executionEvidence = '' }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!withdrawalId || !['processing', 'completed'].includes(status)) {
      throw new Error('Invalid execution status.');
    }
    if (!String(processingReference || '').trim()) {
      throw new Error('Processing reference is required.');
    }

    const wdRef = doc(db, 'withdrawals', withdrawalId);
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();
    let userEmail = '';
    let wdAmount = 0;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(wdRef);
      if (!snap.exists()) throw new Error('Withdrawal not found.');
      const wd = snap.data();
      if (!['approved', 'processing'].includes(wd.status)) {
        throw new Error('Withdrawal must be approved before execution.');
      }

      const userRef = doc(db, 'users', wd.userId);
      const userSnap = status === 'completed' ? await tx.get(userRef) : null;
      if (status === 'completed' && !userSnap?.exists()) {
        throw new Error('Investor profile not found.');
      }

      userEmail = wd.userEmail;
      wdAmount = wd.amount;

      tx.update(wdRef, {
        status,
        processingReference: String(processingReference).trim(),
        executionEvidence: String(executionEvidence || '').slice(0, 500),
        completedBy: status === 'completed' ? adminId : null,
        completedAt: status === 'completed' ? now : null,
      });

      if (status === 'completed') {
        const uData = userSnap.data();
        const nextReserved = Number((Math.max(0, (Number(uData.reservedBalance) || 0) - wd.amount)).toFixed(2));
        const nextWithdrawn = Number(((Number(uData.totalWithdrawn) || 0) + wd.amount).toFixed(2));
        tx.update(userRef, {
          reservedBalance: nextReserved,
          totalWithdrawn: nextWithdrawn,
        });
        const ledgerRef = doc(collection(db, 'transactions'));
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

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: `withdrawal_${status}`,
        affectedUserId: wd.userId,
        affectedRecordId: withdrawalId,
        metadata: { processingReference },
        timestamp: now,
      });
    });

    if (status === 'completed' && userEmail) {
      await sendNotificationEmail({
        to: userEmail,
        subject: `Withdrawal Completed (${withdrawalId})`,
        text: `Your withdrawal (${withdrawalId}) for $${Number(wdAmount).toFixed(2)} has been completed. Reference: ${processingReference}`,
      });
    }

    return { withdrawalId, status };
  },

  async adminManageUser({ targetUid, accountStatus, verificationStatus }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!targetUid) throw new Error('Target user ID required.');
    if (targetUid === adminId && accountStatus === 'suspended') {
      throw new Error('Administrators cannot suspend their own account.');
    }

    const updates = {};
    if (['active', 'suspended'].includes(accountStatus)) updates.accountStatus = accountStatus;
    if (['unverified', 'pending', 'verified'].includes(verificationStatus)) {
      updates.verificationStatus = verificationStatus;
    }

    await updateDoc(doc(db, 'users', targetUid), updates);
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'user_updated',
      affectedUserId: targetUid,
      affectedRecordId: targetUid,
      metadata: updates,
      timestamp: new Date().toISOString(),
    });
    return { targetUid, updates };
  },

  async adminUpdateUserBalances({
    targetUid,
    availableBalance,
    totalDeposited,
    totalAccountBalance = null,
    note = '',
  }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!targetUid) throw new Error('Target user ID is required.');

    const nextAvailable = Number(availableBalance);
    const nextTotalDeposited = Number(totalDeposited);
    const hasCustomTotal =
      totalAccountBalance !== null &&
      totalAccountBalance !== '' &&
      totalAccountBalance !== undefined;
    const nextTotalBalance = hasCustomTotal ? Number(totalAccountBalance) : null;

    if (!Number.isFinite(nextAvailable) || nextAvailable < 0 || nextAvailable > 100000000) {
      throw new Error('Available balance must be between $0 and $100,000,000.');
    }
    if (!Number.isFinite(nextTotalDeposited) || nextTotalDeposited < 0 || nextTotalDeposited > 100000000) {
      throw new Error('Total approved deposits must be between $0 and $100,000,000.');
    }
    if (
      hasCustomTotal &&
      (!Number.isFinite(nextTotalBalance) || nextTotalBalance < 0 || nextTotalBalance > 100000000)
    ) {
      throw new Error('Total account balance must be between $0 and $100,000,000.');
    }

    const roundedAvailable = Number(nextAvailable.toFixed(2));
    const roundedTotalDeposited = Number(nextTotalDeposited.toFixed(2));
    const roundedTotalBalance = hasCustomTotal ? Number(nextTotalBalance.toFixed(2)) : null;
    const userRef = doc(db, 'users', targetUid);
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('User profile not found.');
      const prev = snap.data();

      tx.update(userRef, {
        availableBalance: roundedAvailable,
        totalDeposited: roundedTotalDeposited,
        totalAccountBalance: roundedTotalBalance,
      });

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: 'admin_balance_edited',
        affectedUserId: targetUid,
        affectedRecordId: targetUid,
        metadata: {
          previousAvailableBalance: Number(prev.availableBalance || 0),
          newAvailableBalance: roundedAvailable,
          previousTotalDeposited: Number(prev.totalDeposited || 0),
          newTotalDeposited: roundedTotalDeposited,
          previousTotalAccountBalance: prev.totalAccountBalance ?? null,
          newTotalAccountBalance: roundedTotalBalance,
          note: String(note || '').trim().slice(0, 300),
        },
        timestamp: now,
      });
    });

    return {
      targetUid,
      availableBalance: roundedAvailable,
      totalDeposited: roundedTotalDeposited,
      totalAccountBalance: roundedTotalBalance,
    };
  },

  async adminSaveProduct({ productId, payload }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!payload?.name?.trim()) throw new Error('Product name is required.');
    const min = Number(payload.minimumAmount);
    const max = Number(payload.maximumAmount);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max < min) {
      throw new Error('Minimum and maximum amounts must be valid positive numbers with max >= min.');
    }

    const refDoc = productId
      ? doc(db, 'investmentProducts', productId)
      : doc(collection(db, 'investmentProducts'));
    const now = new Date().toISOString();
    const data = {
      productId: refDoc.id,
      name: String(payload.name).trim(),
      description: String(payload.description || ''),
      minimumAmount: min,
      maximumAmount: max,
      duration: String(payload.duration || `${payload.durationDays || 90} Days`),
      durationDays: Number(payload.durationDays || 90),
      participationRate: Math.min(3, Math.max(0.05, Number(payload.participationRate || 1.0))),
      returnMethodology: String(payload.returnMethodology || ''),
      exposureType: String(payload.exposureType || 'Indirect Market-Linked Exposure (Non-Equity)'),
      riskDisclosure: String(payload.riskDisclosure || ''),
      status: payload.status === 'inactive' ? 'inactive' : 'active',
      updatedAt: now,
    };
    if (!productId) data.createdAt = now;

    await setDoc(refDoc, data, { merge: true });
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: productId ? 'product_updated' : 'product_created',
      affectedRecordId: refDoc.id,
      metadata: { name: data.name, status: data.status },
      timestamp: now,
    });
    return data;
  },

  async adminDeleteCryptoAsset(assetId) {
    const { uid: adminId } = await assertAdminProfile();
    if (!assetId) throw new Error('Asset ID is required.');
    await deleteDoc(doc(db, 'cryptoSettings', assetId));
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'crypto_config_deleted',
      affectedRecordId: assetId,
      timestamp: new Date().toISOString(),
    });
    return { deleted: true, assetId };
  },

  async adminUpdateInvestment({ investmentId, status, performanceDelta = 0, note = '', settlePnl = null }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!investmentId) throw new Error('Investment ID is required.');

    const invRef = doc(db, 'investments', investmentId);
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(invRef);
      if (!snap.exists()) throw new Error('Investment record not found.');
      const inv = snap.data();
      const userRef = doc(db, 'users', inv.userId);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('Investor profile not found.');
      const uData = userSnap.data();
      const delta = Number(performanceDelta) || 0;

      let updatedUnrealized = inv.unrealizedReturn || 0;
      const updates = {};

      if (delta !== 0) {
        updatedUnrealized = Number((updatedUnrealized + delta).toFixed(2));
        updates.unrealizedReturn = updatedUnrealized;
        updates.performanceRecords = arrayUnion({
          date: now,
          deltaAmount: delta,
          note: String(note || 'Admin-verified mark-to-market adjustment').slice(0, 300),
        });
        tx.update(userRef, {
          unrealizedPerformance: Number(((Number(uData.unrealizedPerformance) || 0) + delta).toFixed(2)),
        });
      }

      if (['active', 'matured', 'closed', 'cancelled'].includes(status) && status !== inv.status) {
        updates.status = status;
        if (inv.status === 'active' && (status === 'matured' || status === 'closed')) {
          const finalPnl =
            typeof settlePnl === 'number' && Number.isFinite(settlePnl)
              ? Number(settlePnl.toFixed(2))
              : updatedUnrealized;
          const payout = Math.max(0, Number((inv.principalAmount + finalPnl).toFixed(2)));
          updates.realizedReturn = finalPnl;
          updates.unrealizedReturn = 0;
          tx.update(userRef, {
            activeInvestmentValue: Number(
              (Math.max(0, (Number(uData.activeInvestmentValue) || 0) - inv.principalAmount)).toFixed(2)
            ),
            availableBalance: Number(((Number(uData.availableBalance) || 0) + payout).toFixed(2)),
            realizedPerformance: Number(((Number(uData.realizedPerformance) || 0) + finalPnl).toFixed(2)),
            unrealizedPerformance: Number(
              ((Number(uData.unrealizedPerformance) || 0) - (Number(inv.unrealizedReturn) || 0)).toFixed(2)
            ),
          });
          const ledgerRef = doc(collection(db, 'transactions'));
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

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: 'investment_updated',
        affectedUserId: inv.userId,
        affectedRecordId: investmentId,
        metadata: { status: updates.status || inv.status, delta, note },
        timestamp: now,
      });
    });

    return { investmentId, status };
  },

  async adminSaveCryptoAsset({ assetId, payload }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!payload?.symbol?.trim() || !payload?.walletAddress?.trim()) {
      throw new Error('Asset symbol and wallet address are required.');
    }
    const refDoc = assetId
      ? doc(db, 'cryptoSettings', assetId)
      : doc(collection(db, 'cryptoSettings'));
    const now = new Date().toISOString();
    const data = {
      assetId: refDoc.id,
      symbol: String(payload.symbol).trim().toUpperCase(),
      name: String(payload.name || payload.symbol).trim(),
      network: String(payload.network || ''),
      walletAddress: String(payload.walletAddress).trim(),
      qrCodeUrl: String(payload.qrCodeUrl || '').trim(),
      instructions: String(payload.instructions || ''),
      enabled: Boolean(payload.enabled),
      updatedAt: now,
    };
    await setDoc(refDoc, data, { merge: true });
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'crypto_config_updated',
      affectedRecordId: refDoc.id,
      metadata: { symbol: data.symbol, network: data.network, enabled: data.enabled },
      timestamp: now,
    });
    return data;
  },

  async adminDeleteCryptoAsset(assetId) {
    const { uid: adminId } = await assertAdminProfile();
    if (!assetId) throw new Error('Asset ID is required.');
    await deleteDoc(doc(db, 'cryptoSettings', assetId));
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'crypto_config_deleted',
      affectedRecordId: assetId,
      timestamp: new Date().toISOString(),
    });
    return { deleted: true, assetId };
  },

  async adminUpdatePlatformConfig(updates) {
    const { uid: adminId } = await assertAdminProfile();
    const now = new Date().toISOString();
    const allowed = {
      supportEmail: String(updates.supportEmail || '').slice(0, 150),
      supportHours: String(updates.supportHours || '').slice(0, 100),
      whatsappNumber: String(updates.whatsappNumber || '').trim().slice(0, 40),
      marketSource: String(updates.marketSource || '').slice(0, 120),
      marketSyncIntervalMinutes: Number(updates.marketSyncIntervalMinutes || 1),
      updatedAt: now,
    };
    await setDoc(doc(db, 'platformConfig', 'general'), allowed, { merge: true });
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'platform_config_updated',
      metadata: allowed,
      timestamp: now,
    });
    return allowed;
  },

  async adminResolveTicket(ticketId, status = 'resolved') {
    const { uid: adminId } = await assertAdminProfile();
    if (!ticketId || !['open', 'resolved'].includes(status)) {
      throw new Error('Valid ticketId and status required.');
    }
    await updateDoc(doc(db, 'supportTickets', ticketId), { status });
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'support_ticket_updated',
      affectedRecordId: ticketId,
      metadata: { status },
      timestamp: new Date().toISOString(),
    });
    return { ticketId, status };
  },

  async adminPublishStarterCatalog({ products = true, crypto = true } = {}) {
    const { uid: adminId } = await assertAdminProfile();
    const now = new Date().toISOString();

    if (products) {
      for (const item of STARTER_INVESTMENT_PRODUCTS) {
        const refDoc = doc(db, 'investmentProducts', item.productId);
        const existing = await getDoc(refDoc);
        if (!existing.exists()) {
          await setDoc(refDoc, { ...item, createdAt: now, updatedAt: now });
        }
      }
    }

    if (crypto) {
      for (const asset of STARTER_CRYPTO_ASSETS) {
        const refDoc = doc(db, 'cryptoSettings', asset.assetId);
        const existing = await getDoc(refDoc);
        if (!existing.exists()) {
          await setDoc(refDoc, { ...asset, updatedAt: now });
        }
      }
    }

    await setDoc(
      doc(db, 'platformConfig', 'general'),
      { ...DEFAULT_PUBLIC_CONFIG, catalogSeeded: true, updatedAt: now },
      { merge: true }
    );

    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'starter_catalog_published',
      metadata: { products, crypto },
      timestamp: now,
    });
    return { published: true };
  },

  async adminCreditUserDeposit({ targetUid, amount, asset = 'USDT', note = '' }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!targetUid) throw new Error('Target user ID is required.');
    if (!isValidPositiveAmount(amount, 1, 10000000)) {
      throw new Error('Deposit credit amount must be between $1 and $10,000,000.');
    }

    const numericAmount = Number(Number(amount).toFixed(2));
    const userRef = doc(db, 'users', targetUid);
    const depositRef = doc(collection(db, 'deposits'));
    const txRef = doc(collection(db, 'transactions'));
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();
    let userEmail = '';

    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');
      const userData = userSnap.data();
      userEmail = userData.email || '';

      tx.update(userRef, {
        availableBalance: Number(((Number(userData.availableBalance) || 0) + numericAmount).toFixed(2)),
        totalDeposited: Number(((Number(userData.totalDeposited) || 0) + numericAmount).toFixed(2)),
      });

      tx.set(depositRef, {
        depositId: depositRef.id,
        userId: targetUid,
        userEmail,
        asset: String(asset || 'USDT').toUpperCase(),
        assetId: 'whatsapp_admin_verified',
        network: 'WhatsApp Verified Crypto Transfer',
        destinationAddress: 'Admin-provided wallet',
        amount: numericAmount,
        transactionHash: 'ADMIN_WHATSAPP_CREDITED',
        proofUrl: null,
        userNotes: '',
        status: 'approved',
        reviewedBy: adminId,
        reviewedAt: now,
        verificationNotes: String(note || 'Verified via WhatsApp and credited by administrator').slice(0, 500),
        createdAt: now,
      });

      tx.set(txRef, {
        transactionId: txRef.id,
        userId: targetUid,
        transactionType: 'deposit_credited',
        amount: numericAmount,
        currency: 'USD',
        asset: String(asset || 'USDT').toUpperCase(),
        reference: depositRef.id,
        status: 'completed',
        createdAt: now,
      });

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: 'admin_manual_deposit_credit',
        affectedUserId: targetUid,
        affectedRecordId: depositRef.id,
        metadata: { amount: numericAmount, asset, note },
        timestamp: now,
      });
    });

    await sendNotificationEmail({
      to: userEmail,
      subject: `Account Credited ($${numericAmount.toFixed(2)})`,
      text: `Your account has been credited with $${numericAmount.toFixed(2)} (${asset}). ${note ? `Note: ${note}` : ''}`,
    });

    return { depositId: depositRef.id, amount: numericAmount };
  },

  async adminApproveAndCompleteWithdrawal({
    withdrawalId,
    processingReference,
    executionEvidence = '',
    adminConfirmedSensitive = false,
  }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!withdrawalId) throw new Error('Withdrawal ID is required.');
    if (!String(processingReference || '').trim()) {
      throw new Error('External payment reference is required to mark paid.');
    }

    const wdRef = doc(db, 'withdrawals', withdrawalId);
    const auditRef = doc(collection(db, 'auditLogs'));
    const now = new Date().toISOString();
    let userEmail = '';
    let wdAmount = 0;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(wdRef);
      if (!snap.exists()) throw new Error('Withdrawal not found.');
      const wd = snap.data();
      if (!['pending', 'under_review', 'approved', 'processing'].includes(wd.status)) {
        throw new Error(`Withdrawal is already finalized (${wd.status}).`);
      }
      if (wd.requiresAdditionalVerification && !adminConfirmedSensitive) {
        throw new Error('Confirm additional verification for withdrawals >= $10,000.');
      }

      const userRef = doc(db, 'users', wd.userId);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('Investor profile not found.');
      const uData = userSnap.data();

      userEmail = wd.userEmail || uData.email || '';
      wdAmount = wd.amount;

      tx.update(wdRef, {
        status: 'completed',
        reviewedBy: wd.reviewedBy || adminId,
        reviewedAt: wd.reviewedAt || now,
        processingReference: String(processingReference).trim(),
        executionEvidence: String(executionEvidence || 'Paid externally by administrator').slice(0, 500),
        completedBy: adminId,
        completedAt: now,
      });

      const nextReserved = Number((Math.max(0, (Number(uData.reservedBalance) || 0) - wd.amount)).toFixed(2));
      const nextWithdrawn = Number(((Number(uData.totalWithdrawn) || 0) + wd.amount).toFixed(2));
      tx.update(userRef, {
        reservedBalance: nextReserved,
        totalWithdrawn: nextWithdrawn,
      });

      const ledgerRef = doc(collection(db, 'transactions'));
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

      tx.set(auditRef, {
        logId: auditRef.id,
        administratorId: adminId,
        action: 'withdrawal_completed',
        affectedUserId: wd.userId,
        affectedRecordId: withdrawalId,
        metadata: { processingReference },
        timestamp: now,
      });
    });

    if (userEmail) {
      await sendNotificationEmail({
        to: userEmail,
        subject: `Withdrawal Paid (${withdrawalId})`,
        text: `Your withdrawal request (${withdrawalId}) for $${Number(wdAmount).toFixed(2)} has been approved and paid externally. Reference: ${processingReference}`,
      });
    }

    return { withdrawalId, status: 'completed' };
  },

  // Manual Transaction History (separate from automatic verified ledger)
  async adminSaveManualTransaction({
    recordId = null,
    targetUid,
    targetEmail = '',
    transactionDate,
    amount,
    currency,
    description = '',
    source = 'admin_manual',
  }) {
    const { uid: adminId } = await assertAdminProfile();
    if (!targetUid) throw new Error('Target user ID is required.');
    const cur = String(currency || '').trim().toUpperCase();
    if (!['BTC', 'USDT'].includes(cur)) {
      throw new Error('Currency must be BTC or USDT.');
    }
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error('Amount must be a positive number.');
    }
    if (!transactionDate || !/^\d{4}-\d{2}-\d{2}/.test(String(transactionDate))) {
      throw new Error('Valid transaction date (YYYY-MM-DD) is required.');
    }

    const now = new Date().toISOString();
    const refDoc = recordId
      ? doc(db, 'manualTransactions', recordId)
      : doc(collection(db, 'manualTransactions'));

    const record = {
      recordId: refDoc.id,
      userId: targetUid,
      userEmail: String(targetEmail || '').trim(),
      transactionDate: String(transactionDate).slice(0, 10),
      amount: Number(num.toFixed(8)),
      currency: cur,
      description: String(description || '').trim().slice(0, 240),
      source: ['admin_manual', 'csv_upload', 'pdf_upload'].includes(source) ? source : 'admin_manual',
      createdBy: adminId,
      updatedAt: now,
    };
    if (!recordId) record.createdAt = now;

    await setDoc(refDoc, record, { merge: true });

    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: recordId ? 'manual_tx_updated' : 'manual_tx_created',
      affectedUserId: targetUid,
      affectedRecordId: refDoc.id,
      metadata: {
        transactionDate: record.transactionDate,
        amount: record.amount,
        currency: record.currency,
        source: record.source,
      },
      timestamp: now,
    });

    return record;
  },

  async adminDeleteManualTransaction(recordId, targetUid = '') {
    const { uid: adminId } = await assertAdminProfile();
    if (!recordId) throw new Error('Record ID is required.');
    await deleteDoc(doc(db, 'manualTransactions', recordId));
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(auditRef, {
      logId: auditRef.id,
      administratorId: adminId,
      action: 'manual_tx_deleted',
      affectedUserId: targetUid || null,
      affectedRecordId: recordId,
      timestamp: new Date().toISOString(),
    });
    return { deleted: true, recordId };
  },

  async uploadManualTransactionsBatch({ records, source = 'csv_upload', targetUid = null, targetEmail = '' }) {
    const { uid, profile } = await assertCurrentUserProfile();
    const isAdminActor = profile?.role === 'admin';
    const ownerUid = isAdminActor && targetUid ? targetUid : uid;
    const ownerEmail = isAdminActor && targetEmail ? targetEmail : profile?.email || '';
    const allowedSource = ['csv_upload', 'pdf_upload', 'admin_manual'].includes(source)
      ? source
      : 'csv_upload';
    const finalSource = isAdminActor ? allowedSource : allowedSource === 'pdf_upload' ? 'pdf_upload' : 'csv_upload';

    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('No transaction records to save.');
    }

    const now = new Date().toISOString();
    const saved = [];
    for (const item of records) {
      const cur = String(item.currency || '').trim().toUpperCase();
      const num = Number(item.amount);
      const dt = String(item.transactionDate || '').slice(0, 10);
      if (!['BTC', 'USDT'].includes(cur) || !Number.isFinite(num) || num <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
        continue;
      }
      const refDoc = doc(collection(db, 'manualTransactions'));
      const rec = {
        recordId: refDoc.id,
        userId: ownerUid,
        userEmail: ownerEmail,
        transactionDate: dt,
        amount: Number(num.toFixed(8)),
        currency: cur,
        description: String(item.description || '').trim().slice(0, 240),
        source: finalSource,
        createdBy: uid,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(refDoc, rec);
      saved.push(rec);
    }

    if (saved.length === 0) {
      throw new Error('No valid BTC/USDT records were found to save.');
    }

    if (isAdminActor) {
      const auditRef = doc(collection(db, 'auditLogs'));
      await setDoc(auditRef, {
        logId: auditRef.id,
        administratorId: uid,
        action: 'manual_tx_bulk_imported',
        affectedUserId: ownerUid,
        metadata: { count: saved.length, source: finalSource },
        timestamp: now,
      });
    }

    return { count: saved.length, records: saved };
  },
};
