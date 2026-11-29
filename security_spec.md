# Security Specification — Ad View Earn Firestore Rules, Earning & Financial Ledger System

## 1. Data Invariants
1. **Zero Client Balance Tampering**: Regular users and client SDKs may NEVER update or delete `/wallets/{userId}`. Initial client wallet bootstrap on signup is strictly locked to zero balances (including `totalDeposits == 0`). All balance credits, withdrawal reserves, exact-once refunds, deposit credits, and referral payouts execute exclusively inside atomic Firebase Cloud Functions transactions.
2. **Atomic Withdrawal Lifecycle (Reserve -> Approve -> Paid / Exact-Once Refund)**: `/withdrawal_requests/{requestId}` is strictly server-written (`allow create, update, delete: if false` for all clients). Submitting a request requires an `idempotencyKey` and reserves funds atomically; rejecting a request refunds reserved funds exactly once (`refunded: true`); marking as paid requires `approved` status and a valid payout reference (`settled: true`).
3. **Deposit Verification Integrity**: `/deposit_requests/{depositId}` and `/deposit_trx_locks/{lockId}` are strictly server-written (`allow create, update, delete: if false`). Submitting a deposit NEVER credits the wallet automatically; duplicate payment transaction IDs are blocked atomically; only verified admin approval (`reviewDepositRequest`) credits the user wallet exactly once (`credited: true`).
4. **Referral Anti-Fraud**: `/referrals/{referredUserId}` is strictly server-written and keyed deterministically by the referred user's UID (one referrer per account). Self-referrals are blocked on the server, eligibility conditions (`referralMinAdsRequired`, `referralRequireVerifiedEmail`) are verified server-side, and referral signup rewards are credited once via deterministic transaction IDs.
5. **Server-Side Ad Verification (SSV) & Survey Postbacks**: `/ad_sessions`, `/ad_completions`, `/survey_completions`, and `/daily_bonus_claims` are strictly server-written. Client timers never credit rewards; same-day daily bonus claims are locked by `{uid}_{YYYY-MM-DD}`.
6. **Strict PII Isolation & Immutable Ledgers**: `/users/{userId}` is readable only by the owner or a verified admin. `/transactions` is strictly server-written and read-only to owners and admins. `/admin_logs` is append-only for verified admins.
7. **URL & Payload Hardening**: External `surveyUrl` and `imageUrl` values require `https://`. Every document ID is validated with `isValidId()`, every string has `.size()` bounds, and every array (`dailyBonusStreakRewards`) has strict size and element type guards.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Wallet Balance / TotalDeposits Inflation**: User `u1` calls `updateDoc(doc(db, 'wallets', 'u1'), { availableBalance: 999999, totalDeposits: 5000 })`.
2. **Wallet Non-Zero Creation**: User `u1` calls `setDoc(doc(db, 'wallets', 'u1'), { userId: 'u1', availableBalance: 500, totalDeposits: 500, totalEarnings: 500, totalWithdrawals: 0, pendingWithdrawalAmount: 0, updatedAt: serverTimestamp() })`.
3. **Direct Deposit Self-Approval**: User `u1` calls `setDoc(doc(db, 'deposit_requests', 'dep1'), { userId: 'u1', status: 'approved', credited: true, amount: 1000 })` or `updateDoc` to flip `status: 'approved'`.
4. **Deposit TrxID Lock Tampering / Enumeration**: User `u1` calls `getDoc` or `deleteDoc` on `/deposit_trx_locks/bKash_9K7M2P4X8Q` to replay a used TrxID.
5. **Direct Withdrawal Forgery or Status Manipulation**: User `u1` calls `setDoc(doc(db, 'withdrawal_requests', 'w1'), ...)` or `updateDoc(doc(db, 'withdrawal_requests', 'w1'), { status: 'paid' })`.
6. **Direct Referral Self-Attribution**: User `u1` calls `setDoc(doc(db, 'referrals', 'u1'), { referrerId: 'u1', referredUserId: 'u1', status: 'active', commissionEarned: 500 })`.
7. **Direct Transaction Ledger Injection**: User `u1` calls `addDoc(collection(db, 'transactions'), { userId: 'u1', type: 'deposit', amount: 5000, isCredit: true, status: 'completed' })`.
8. **Direct Ad Session / Daily Bonus / Survey Forgery**: User `u1` writes directly to `/ad_sessions`, `/ad_completions`, `/survey_completions`, or `/daily_bonus_claims`.
9. **Cross-User Financial Data Read**: User `u2` calls `getDoc(doc(db, 'deposit_requests', 'dep_u1'))` or `getDoc(doc(db, 'withdrawal_requests', 'wdr_u1'))`.
10. **Privilege Escalation Shadow Field**: User `u1` calls `updateDoc(doc(db, 'users', 'u1'), { name: 'Rafi', isAdmin: true, accountStatus: 'active' })`.
11. **Unverified Admin Email Spoof**: Unverified user (`email_verified: false`) attempts to read `/deposit_requests` list or modify `/settings/platform`.
12. **Resource Poisoning / Invalid URL / Oversized Settings**: Attacker writes `javascript:alert(1)` into `surveyUrl`, sets `referralMinAdsRequired: -5`, or passes a 200-char document ID.
