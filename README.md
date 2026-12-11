# VoltEdge Capital — Tesla-Linked Investment Management Platform

A full-stack, real-time investment management platform built with **React, Vite, Tailwind CSS, Recharts, Lucide React, Firebase (Auth, Cloud Firestore, Storage), and Vercel Serverless Functions**.

> **Compliance Notice:** VoltEdge Capital is an independent investment-management interface and is **not** affiliated with Tesla, Inc. Live real-money brokerage execution, custody, and automated payouts remain disabled (`VITE_LIVE_OPERATIONS_ENABLED=false`) until appropriate regulatory authorization, licensed brokerage integration, and custody arrangements are completed.

## Key Features

- **Real-Time Tesla (`TSLA`) Stock Marketing:** Live `TSLA` price & interactive Recharts graph (`1D`, `5D`, `1M`, `3M`, `6M`, `1Y`) with 15-second live polling, optional Finnhub WebSocket ticks, and explicit loading/error/unavailable states (never fabricates live prices).
- **Zero Mock Data:** 100% backed by Firebase Authentication, Cloud Firestore (`onSnapshot` real-time listeners + atomic `runTransaction` ledger updates), and Firebase Storage.
- **Light & Dark Mode:** Persistent theme switcher across public pages, Investor Dashboard, and Admin Console.
- **Authentication & RBAC:** Registration, email verification gating, password reset, show/hide password toggles, and strict role separation (`user` vs `admin`) enforced by [`firestore.rules`](firestore.rules).
- **Investor Dashboard:** Real-time overview metrics & ledger-backed Recharts visualizations, investment allocations, cryptocurrency deposit submissions with duplicate hash prevention, fund-reserving withdrawal requests, transaction ledger, profile, security, and support tickets.
- **Administrator Console:** Real-time oversight of users, manual 4-point deposit verification, two-stage withdrawal approval & settlement execution, investment product & performance management, crypto wallet configuration, market settings, CSV exports, and immutable audit logs.

## Running Locally

```bash
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
```

## Deploying Firebase Rules & Vercel Hosting

1. Deploy Firestore security rules & composite indexes (free Spark plan):
   ```bash
   npx firebase login
   npx firebase deploy --only firestore
   ```
2. Deploy to **Vercel** (uses [`vercel.json`](vercel.json), [`api/market/tsla.js`](api/market/tsla.js), and [`api/email/send.js`](api/email/send.js)) and set your `VITE_FIREBASE_*` variables in **Vercel → Settings → Environment Variables** (plus optional `MARKET_API_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`).
3. Add your Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
4. Register your admin user on `/register`, verify the email, and set `role: "admin"` on their `users/{uid}` document in Firestore.
