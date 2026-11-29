# Ad View Earn

**Ad View Earn** is a mobile-first Bengali rewarded advertising, survey, daily check-in, referral, and digital wallet web application with an integrated real-time Admin Panel at `/admin`. Built with React, TypeScript, Tailwind CSS, Vite, and Firebase (Authentication, Cloud Firestore, Storage, and Cloud Functions).

---

## 1. Project Overview

### User Panel (`/`)
- **Authentication**: Email/password registration (with optional referral code), login, forgot password, persistent sessions, and profile management.
- **Dashboard**: Real-time Available Balance card, Quick Actions (Watch Ads, Surveys, Daily Bonus, Add Funds, Referrals, My Earnings, Support, Settings), Today's / Total Earnings, Total Referrals, and Recent Activities.
- **Earning Modules**:
  - **Watch Ads & Earn (`/ads`)**: Verified ad sessions backed by server-side callback architecture (`createAdViewSession`, `adProviderSsvCallback`).
  - **Surveys (`/surveys`)**: In-app and external partner survey session tracking (`startSurveySession`, `submitInAppSurvey`, `surveyProviderPostback`).
  - **Daily Bonus (`/bonus`)**: 7-day consecutive login streak enforced once per calendar day (Asia/Dhaka) in Cloud Functions (`claimDailyBonus`).
  - **Referral System (`/referral`)**: Unique referral code/link sharing, eligibility tracking (minimum verified ads & optional email verification), and one-time server-side signup/commission bonuses.
- **Wallet & Payouts (`/wallet`, `/withdraw`, `/add-funds`)**:
  - Live balances (`Available`, `Total Earnings`, `Total Withdrawals`, `Pending Withdrawals`, `Total Deposits`) and filterable transaction ledgers.
  - Withdrawal requests via **bKash**, **Nagad**, and **Rocket** with live fee/net payout preview and atomic balance reservation.
  - Deposit requests with unique TrxID submission and admin verification workflow.
- **Account & Communication**: Notifications (`/notifications`), Profile (`/profile`), Settings (`/settings`), and Support Tickets (`/support`).

### Admin Panel (`/admin`)
- Protected by Firebase Authentication + Admin Custom Claims (`admin: true` or `role: "admin"`) and `/admins/{uid}` verification.
- Modules:
  - **Dashboard (`/admin`)**: Real-time platform KPIs, alerts for pending withdrawals & deposits.
  - **Users (`/admin/users`)**: Search by name/email/UID, inspect wallet & transactions, block/unblock accounts.
  - **Advertisements (`/admin/ads`)**: Full CRUD, raster image upload to Firebase Storage, reward/duration/daily limit & active status controls.
  - **Surveys (`/admin/surveys`)**: Full CRUD, reward & status controls, completion records inspector.
  - **Withdrawals (`/admin/withdrawals`)**: Filter & search queue, Approve, Reject (atomic one-time refund), and Mark Paid with TrxID.
  - **Deposits (`/admin/deposits`)**: Verify manual bKash/Nagad/Rocket TrxIDs, Approve (atomic one-time wallet credit), or Reject.
  - **Transactions (`/admin/transactions`)**: Global audit ledger with type filters and CSV export.
  - **Referrals (`/admin/referrals`)**: Configure signup bonus, activity commission %, minimum verified ads, email verification toggle, and inspect attribution logs.
  - **Notifications (`/admin/notifications`)**: Send targeted single-user or broadcast platform announcements to `/notifications`.
  - **Platform Settings (`/admin/settings`)**: App name, support contacts, limits, fees, 7-day daily bonus rewards, payment methods, user registration toggle, and maintenance mode.
  - **Audit Logs (`/admin/logs`)**: Immutable append-only log of all administrative actions.

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Lucide React
- **Backend & Database**: Firebase Authentication, Cloud Firestore (named database), Firebase Storage, Firebase Cloud Functions v2 (Node.js 20, TypeScript)
- **Hosting**: Firebase Hosting (SPA rewrite to `/index.html`)

---

## 3. Installation Steps

### Prerequisites
- Node.js 20+ and npm
- Firebase CLI (`npm install -g firebase-tools`)

### Setup
```bash
# 1. Install frontend dependencies
npm install

# 2. Install Cloud Functions dependencies
cd functions
npm install
cd ..

# 3. Run local development server (port 3000)
npm run dev

# 4. Build production frontend bundle
npm run build
```

---

## 4. Firebase Project Configuration

This application is pre-configured for the Firebase project:
- **Project ID**: `rjworldbdcom`
- **Firestore Database ID**: `ai-studio-adviewearn-45ce2c7d-66ce-436d-b6fe-c88082d13896`
- **Storage Bucket**: `rjworldbdcom.firebasestorage.app`

Runtime configuration is loaded from `/firebase-applet-config.json` (or overridden via `VITE_FIREBASE_*` environment variables in `src/services/firebase.ts`).

---

## 5. Environment Variables

Copy `.env.example` to `.env` for local overrides if needed.

### Public Client Variables (`VITE_*`)
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_ID`

### Server-Only Cloud Functions Secrets (NEVER expose in frontend)
Set these securely in Google Cloud Secret Manager via Firebase CLI before deploying Functions:
```bash
firebase functions:secrets:set AD_SSV_SIGNING_SECRET
firebase functions:secrets:set SURVEY_POSTBACK_SECRET
```
- `FIRESTORE_DATABASE_ID`: `ai-studio-adviewearn-45ce2c7d-66ce-436d-b6fe-c88082d13896` (already defaulted in `functions/src/index.ts`).
- `AD_SSV_SIGNING_SECRET`: Shared HMAC secret (or provider signature key) used to verify rewarded ad SSV callbacks in `adProviderSsvCallback`.
- `SURVEY_POSTBACK_SECRET`: Shared secret used to verify external survey provider postbacks in `surveyProviderPostback`.

---

## 6. Admin Account Creation

1. Open **Firebase Console → Authentication → Users** in project `rjworldbdcom` (or register an account in the app).
2. Create or locate the administrator's email/password account and copy its **User UID**.
3. Grant admin custom claims and create the `/admins/{uid}` document as shown in Section 7.
4. Sign in at `/admin/login`.

---

## 7. Admin Custom Claims Setup

Both `firestore.rules` and `functions/src/index.ts` enforce admin authorization via Firebase Custom Claims (`admin: true` or `role: "admin"`) and/or a document in `/admins/{uid}`.

Run a one-time local Node.js script with a Firebase Admin SDK service account key (never commit service account JSON files to Git):

```js
// scripts/set-admin.mjs (run locally once, do NOT commit credentials)
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'node:fs';

const serviceAccount = JSON.parse(fs.readFileSync('./serviceAccountKey.json', 'utf8'));
const app = initializeApp({ credential: cert(serviceAccount) });

const TARGET_UID = 'PASTE_ADMIN_USER_UID_HERE';
const TARGET_EMAIL = 'admin@yourdomain.com';

await getAuth(app).setCustomUserClaims(TARGET_UID, { admin: true, role: 'admin' });

const db = getFirestore(app, 'ai-studio-adviewearn-45ce2c7d-66ce-436d-b6fe-c88082d13896');
await db.collection('admins').doc(TARGET_UID).set(
  {
    uid: TARGET_UID,
    email: TARGET_EMAIL,
    role: 'admin',
    active: true,
    updatedAt: new Date(),
  },
  { merge: true }
);

console.log('Admin custom claim and /admins document configured for', TARGET_EMAIL);
```

After running the script, sign out and sign back in at `/admin/login` so the ID token refreshes with the new claim.

---

## 8. Firestore Rules & Indexes Deployment

```bash
# Authenticate CLI and select project
firebase login
firebase use rjworldbdcom

# Deploy Firestore security rules & indexes to the named database
firebase deploy --only firestore

# Deploy Firebase Storage security rules
firebase deploy --only storage
```

---

## 9. Cloud Functions Deployment

```bash
# 1. Verify TypeScript compilation inside functions/
cd functions
npm install
npm run build
cd ..

# 2. Configure required secrets (if not already set)
firebase functions:secrets:set AD_SSV_SIGNING_SECRET
firebase functions:secrets:set SURVEY_POSTBACK_SECRET

# 3. Deploy all Cloud Functions
firebase deploy --only functions
```

Once deployed, copy the HTTPS URLs for `adProviderSsvCallback` and `surveyProviderPostback` into your rewarded ad network (e.g., Google AdMob / Unity Ads / AppLovin) and survey provider dashboards.

---

## 10. Firebase Hosting Deployment

```bash
# 1. Build optimized production assets into dist/
npm run build

# 2. Deploy to Firebase Hosting
firebase deploy --only hosting
```

Or deploy everything together in a single command:
```bash
npm run build && firebase deploy
```

---

## Third-Party Integrations Required Before Live Payouts

The following external provider integrations require your own merchant/publisher accounts and credentials before accepting automated live money movement:
1. **Rewarded Advertising Provider** (Google AdMob, Unity Ads, or AppLovin): Integrate the publisher ad unit IDs in `/admin/ads` and configure the provider's SSV callback URL + `AD_SSV_SIGNING_SECRET`.
2. **External Survey Provider** (BitLabs, CPX Research, or Pollfish): Configure the partner postback URL + `SURVEY_POSTBACK_SECRET` (in-app custom surveys already work directly via Cloud Functions).
3. **Mobile Financial Services (bKash / Nagad / Rocket)**: Currently uses a verified manual review workflow (users submit TrxID for deposits; admins record payout TrxID on withdrawals). For automated instant payouts/deposits, integrate official bKash/Nagad/Rocket Merchant API credentials inside Cloud Functions.
