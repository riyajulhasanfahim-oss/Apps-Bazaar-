import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';

const app = admin.initializeApp();

const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-adviewearn-45ce2c7d-66ce-436d-b6fe-c88082d13896';
const db = getFirestore(app, DATABASE_ID);

const DEFAULT_BONUS_SCHEDULE = [5, 10, 12, 15, 20, 25, 50];

function requireAuth(request: { auth?: { uid: string; token: Record<string, unknown> } }) {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  return request.auth;
}

async function requireAdminAsync(request: {
  auth?: { uid: string; token: Record<string, unknown> };
}) {
  const auth = requireAuth(request);
  if (auth.token.admin === true) {
    return auth;
  }
  if (auth.token.email === 'frofficialbd1@gmail.com' && auth.token.email_verified === true) {
    return auth;
  }
  const adminSnap = await db.collection('admins').doc(auth.uid).get();
  if (adminSnap.exists) {
    return auth;
  }
  throw new HttpsError('permission-denied', 'Verified administrator privileges are required.');
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 7) return clean || '017****0000';
  return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
}

/**
 * Returns YYYY-MM-DD in Asia/Dhaka (UTC+6) so daily limits & check-in streaks
 * reset deterministically at Bangladesh midnight using server time only.
 */
function getDhakaDayKey(date: Date = new Date()): string {
  const dhakaMs = date.getTime() + 6 * 60 * 60 * 1000;
  const d = new Date(dhakaMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPreviousDhakaDayKey(date: Date = new Date()): string {
  return getDhakaDayKey(new Date(date.getTime() - 24 * 60 * 60 * 1000));
}

function verifyHmacSignature(secret: string, payload: string, providedSignature: string): boolean {
  if (!secret || !providedSignature) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const providedBuf = Buffer.from(providedSignature.trim().toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expected.toLowerCase(), 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function writeAdminLog(params: {
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType:
    | 'user'
    | 'advertisement'
    | 'survey'
    | 'withdrawal'
    | 'deposit'
    | 'referral'
    | 'notification'
    | 'settings'
    | 'admin';
  targetId: string;
  details: string;
}) {
  await db.collection('admin_logs').add({
    adminUid: params.adminUid,
    adminEmail: params.adminEmail || 'admin@adviewearn.app',
    action: params.action.slice(0, 80),
    targetType: params.targetType,
    targetId: params.targetId.slice(0, 128),
    details: params.details.slice(0, 500),
    createdAt: FieldValue.serverTimestamp(),
  });
}

/**
 * Server-authoritative referral eligibility evaluator & exact-once reward settler.
 * Prevents self-referrals, enforces admin eligibility rules, and uses deterministic
 * transaction IDs so duplicate referral payouts are impossible.
 */
async function evaluateAndCreditReferralReward(
  referredUserId: string,
  options?: {
    incrementAds?: boolean;
    commissionSource?: { amount: number; sourceTxId: string; label: string };
  }
): Promise<{ qualifiedNow: boolean; bonusCredited: number; commissionCredited: number }> {
  const refDocRef = db.collection('referrals').doc(referredUserId);
  const settingsRef = db.collection('settings').doc('platform');

  // Pre-read auth verification status outside transaction if needed
  let referredEmailVerified = false;
  try {
    const authUser = await admin.auth().getUser(referredUserId);
    referredEmailVerified = Boolean(authUser.emailVerified);
  } catch {
    referredEmailVerified = false;
  }

  return db.runTransaction(async (tx) => {
    const [refSnap, settingsSnap] = await Promise.all([tx.get(refDocRef), tx.get(settingsRef)]);
    if (!refSnap.exists) {
      return { qualifiedNow: false, bonusCredited: 0, commissionCredited: 0 };
    }

    const refData = refSnap.data()!;
    const referrerId = String(refData.referrerId || '');
    if (!referrerId || referrerId === referredUserId) {
      return { qualifiedNow: false, bonusCredited: 0, commissionCredited: 0 };
    }

    const settings = settingsSnap.data() || {};
    const rewardsEnabled = settings.referralRewardsEnabled !== false;
    const minAdsRequired = Math.max(0, Number(settings.referralMinAdsRequired ?? 3));
    const requireVerifiedEmail = Boolean(settings.referralRequireVerifiedEmail ?? false);
    const signupBonus = Math.max(0, Number(settings.referralSignupBonus ?? 50));
    const commissionPercent = Math.max(0, Math.min(100, Number(settings.referralCommissionPercent ?? 10)));

    const currentAds = Number(refData.adsCompleted ?? 0);
    const nextAds = options?.incrementAds ? currentAds + 1 : currentAds;
    const alreadyCredited = Boolean(refData.rewardCredited === true);
    const alreadyActive = String(refData.status) === 'active';

    const bonusTxRef = db.collection('transactions').doc(`tx_ref_bonus_${referredUserId}`);
    const commTxRef = options?.commissionSource
      ? db.collection('transactions').doc(`tx_ref_comm_${options.commissionSource.sourceTxId}`)
      : null;
    const referrerUserRef = db.collection('users').doc(referrerId);
    const referrerWalletRef = db.collection('wallets').doc(referrerId);

    const [bonusTxSnap, commTxSnap, referrerUserSnap] = await Promise.all([
      tx.get(bonusTxRef),
      commTxRef ? tx.get(commTxRef) : Promise.resolve(null),
      tx.get(referrerUserRef),
    ]);

    if (referrerUserSnap.exists && referrerUserSnap.data()?.accountStatus === 'suspended') {
      if (options?.incrementAds) {
        tx.update(refDocRef, { adsCompleted: nextAds });
      }
      return { qualifiedNow: false, bonusCredited: 0, commissionCredited: 0 };
    }

    const referrerName = String(referrerUserSnap.data()?.name || refData.referrerName || 'Referrer');
    const referredName = String(refData.referredName || 'সদস্য');

    const meetsConditions =
      rewardsEnabled &&
      nextAds >= minAdsRequired &&
      (!requireVerifiedEmail || referredEmailVerified);

    let bonusCredited = 0;
    let commissionCredited = 0;
    let qualifiedNow = false;

    const refPatch: Record<string, unknown> = {
      requiredAds: minAdsRequired,
    };
    if (options?.incrementAds) {
      refPatch.adsCompleted = nextAds;
    }

    if (meetsConditions && !alreadyCredited && !bonusTxSnap.exists) {
      qualifiedNow = true;
      refPatch.status = 'active';
      refPatch.rewardCredited = true;
      refPatch.qualifiedAt = FieldValue.serverTimestamp();

      if (signupBonus > 0) {
        bonusCredited = signupBonus;
        tx.set(bonusTxRef, {
          userId: referrerId,
          userName: referrerName,
          title: `রেফারেল বোনাস — ${referredName}`,
          description: `${referredName} যোগ্যতার শর্ত পূরণ করায় রেফারেল সাইনআপ বোনাস ক্রেডিট হয়েছে।`,
          type: 'referral',
          method: 'System',
          amount: signupBonus,
          isCredit: true,
          status: 'completed',
          reference: `REF-${referredUserId.slice(0, 10).toUpperCase()}`,
          createdAt: FieldValue.serverTimestamp(),
        });

        const notifRef = db.collection('notifications').doc();
        tx.set(notifRef, {
          userId: referrerId,
          title: 'রেফারেল বোনাস যুক্ত হয়েছে',
          message: `আপনার আমন্ত্রিত সদস্য ${referredName} শর্ত পূরণ করায় ৳${signupBonus} ওয়ালেটে যুক্ত হয়েছে।`,
          category: 'bonus',
          read: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    }

    if (
      options?.commissionSource &&
      rewardsEnabled &&
      (alreadyActive || qualifiedNow) &&
      commissionPercent > 0 &&
      commTxRef &&
      commTxSnap &&
      !commTxSnap.exists
    ) {
      const calcCommission = Number(
        ((options.commissionSource.amount * commissionPercent) / 100).toFixed(2)
      );
      if (calcCommission > 0) {
        commissionCredited = calcCommission;
        tx.set(commTxRef, {
          userId: referrerId,
          userName: referrerName,
          title: `রেফারেল কমিশন (${commissionPercent}%) — ${referredName}`,
          description: `${referredName}-এর ${options.commissionSource.label} আয়ের উপর ${commissionPercent}% রেফারেল কমিশন।`,
          type: 'referral',
          method: 'System',
          amount: calcCommission,
          isCredit: true,
          status: 'completed',
          reference: options.commissionSource.sourceTxId,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const totalReferralCredit = Number((bonusCredited + commissionCredited).toFixed(2));
    if (totalReferralCredit > 0) {
      refPatch.commissionEarned = FieldValue.increment(totalReferralCredit);
      tx.set(
        referrerWalletRef,
        {
          userId: referrerId,
          availableBalance: FieldValue.increment(totalReferralCredit),
          totalEarnings: FieldValue.increment(totalReferralCredit),
          todayEarnings: FieldValue.increment(totalReferralCredit),
          referralEarnings: FieldValue.increment(totalReferralCredit),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    if (Object.keys(refPatch).length > 0) {
      tx.update(refDocRef, refPatch);
    }

    return { qualifiedNow, bonusCredited, commissionCredited };
  });
}

/**
 * Shared atomic settlement for verified rewarded ad completion (called ONLY after
 * server-side provider signature verification).
 */
async function settleVerifiedAdSession(params: {
  sessionId: string;
  userId: string;
  providerTransactionId: string;
}): Promise<{ reward: number; alreadyCredited: boolean }> {
  const { sessionId, userId, providerTransactionId } = params;
  const todayKey = getDhakaDayKey();

  const sessionRef = db.collection('ad_sessions').doc(sessionId);
  const completionRef = db.collection('ad_completions').doc(sessionId);
  const userRef = db.collection('users').doc(userId);
  const walletRef = db.collection('wallets').doc(userId);
  const settingsRef = db.collection('settings').doc('platform');

  return db.runTransaction(async (tx) => {
    const [sessionSnap, completionSnap, userSnap, walletSnap, settingsSnap] = await Promise.all([
      tx.get(sessionRef),
      tx.get(completionRef),
      tx.get(userRef),
      tx.get(walletRef),
      tx.get(settingsRef),
    ]);

    if (completionSnap.exists) {
      return {
        reward: Number(completionSnap.data()?.rewardCredited ?? 0),
        alreadyCredited: true,
      };
    }

    if (!sessionSnap.exists) {
      throw new HttpsError('not-found', 'Ad session not found.');
    }
    const session = sessionSnap.data()!;
    if (String(session.userId) !== userId) {
      throw new HttpsError('permission-denied', 'Session owner mismatch.');
    }
    if (session.status === 'verified') {
      return { reward: Number(session.reward ?? 0), alreadyCredited: true };
    }
    if (session.status !== 'pending') {
      throw new HttpsError('failed-precondition', `Ad session is ${session.status}.`);
    }

    const nowMs = Date.now();
    const expiresAtMs =
      session.expiresAt instanceof Timestamp ? session.expiresAt.toMillis() : nowMs + 60000;
    if (nowMs > expiresAtMs) {
      tx.update(sessionRef, { status: 'expired' });
      throw new HttpsError('deadline-exceeded', 'Ad session expired before verification.');
    }

    const startedAtMs =
      session.startedAt instanceof Timestamp ? session.startedAt.toMillis() : 0;
    const requiredDurationSec = Number(session.requiredDurationSec ?? 15);
    if (startedAtMs > 0 && nowMs - startedAtMs < Math.max(requiredDurationSec - 2, 5) * 1000) {
      throw new HttpsError(
        'failed-precondition',
        'Minimum ad viewing duration has not elapsed on server.'
      );
    }

    if (userSnap.exists && userSnap.data()?.accountStatus === 'suspended') {
      throw new HttpsError('permission-denied', 'Account is blocked.');
    }
    if (settingsSnap.data()?.maintenanceMode === true) {
      throw new HttpsError('unavailable', 'Platform is currently in maintenance mode.');
    }

    const adId = String(session.adId || '');
    const adRef = db.collection('advertisements').doc(adId);
    const adSnap = await tx.get(adRef);
    if (!adSnap.exists) {
      throw new HttpsError('not-found', 'Advertisement no longer exists.');
    }
    const ad = adSnap.data()!;
    if (ad.status !== 'active') {
      throw new HttpsError('failed-precondition', 'Advertisement is no longer active.');
    }
    if (Number(ad.viewsCount ?? 0) >= Number(ad.maxViews ?? 0)) {
      throw new HttpsError('failed-precondition', 'Advertisement view cap reached.');
    }

    const walletData = walletSnap.data() || {};
    const dailyLimit = Number(settingsSnap.data()?.dailyAdLimitPerUser ?? 30);
    const sameDay = walletData.lastAdDate === todayKey;
    const watchedToday = sameDay ? Number(walletData.dailyAdsWatched ?? 0) : 0;
    if (watchedToday >= dailyLimit) {
      throw new HttpsError('resource-exhausted', 'Daily ad limit reached.');
    }

    const rewardAmount = Number(ad.reward ?? session.reward ?? 0);
    if (!Number.isFinite(rewardAmount) || rewardAmount <= 0) {
      throw new HttpsError('failed-precondition', 'Invalid reward configuration.');
    }

    const userName = String(userSnap.data()?.name || 'User');
    const txRef = db.collection('transactions').doc(`tx_ad_${sessionId}`);

    tx.update(sessionRef, {
      status: 'verified',
      providerTransactionId: providerTransactionId.slice(0, 160),
      verifiedAt: FieldValue.serverTimestamp(),
    });

    tx.set(completionRef, {
      userId,
      adId,
      adTitle: String(ad.title || session.adTitle || 'Advertisement'),
      sessionId,
      provider: String(session.provider || ad.adProvider || 'google_admob'),
      providerTransactionId: providerTransactionId.slice(0, 160),
      rewardCredited: rewardAmount,
      verifiedByProvider: true,
      completedAt: FieldValue.serverTimestamp(),
    });

    tx.set(txRef, {
      userId,
      userName,
      title: `বিজ্ঞাপন দেখার বোনাস — ${String(ad.title || '')}`,
      description: `ভেরিফায়েড বিজ্ঞাপন (${String(ad.title || adId)}) সম্পন্ন হওয়ায় রিওয়ার্ড ক্রেডিট হয়েছে।`,
      type: 'ad_view',
      method: 'System',
      amount: rewardAmount,
      isCredit: true,
      status: 'completed',
      reference: sessionId,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.update(adRef, {
      viewsCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      walletRef,
      {
        userId,
        availableBalance: FieldValue.increment(rewardAmount),
        totalEarnings: FieldValue.increment(rewardAmount),
        todayEarnings: sameDay
          ? FieldValue.increment(rewardAmount)
          : rewardAmount,
        adEarnings: FieldValue.increment(rewardAmount),
        dailyAdsWatched: sameDay ? FieldValue.increment(1) : 1,
        lastAdDate: todayKey,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { reward: rewardAmount, alreadyCredited: false };
  }).then(async (settled) => {
    if (!settled.alreadyCredited && settled.reward > 0) {
      try {
        await evaluateAndCreditReferralReward(userId, {
          incrementAds: true,
          commissionSource: {
            amount: settled.reward,
            sourceTxId: `tx_ad_${sessionId}`,
            label: 'বিজ্ঞাপন',
          },
        });
      } catch (refErr) {
        console.error('Referral evaluation after ad settlement failed:', refErr);
      }
    }
    return settled;
  });
}

/**
 * 1A. Start Rewarded Ad Session — Creates server-tracked pending session for SSV provider
 */
export const startAdSession = onCall(async (request) => {
  const auth = requireAuth(request);
  const adId = String(request.data?.adId || '').trim();
  if (!adId || !/^[a-zA-Z0-9_-]{1,128}$/.test(adId)) {
    throw new HttpsError('invalid-argument', 'Valid adId is required.');
  }

  const todayKey = getDhakaDayKey();
  const userRef = db.collection('users').doc(auth.uid);
  const adRef = db.collection('advertisements').doc(adId);
  const walletRef = db.collection('wallets').doc(auth.uid);
  const settingsRef = db.collection('settings').doc('platform');

  const [userSnap, adSnap, walletSnap, settingsSnap, existingPendingSnap, todayAdCompletionsSnap] =
    await Promise.all([
      userRef.get(),
      adRef.get(),
      walletRef.get(),
      settingsRef.get(),
      db
        .collection('ad_sessions')
        .where('userId', '==', auth.uid)
        .where('adId', '==', adId)
        .where('status', '==', 'pending')
        .limit(1)
        .get(),
      db
        .collection('ad_completions')
        .where('userId', '==', auth.uid)
        .where('adId', '==', adId)
        .get(),
    ]);

  if (userSnap.exists && userSnap.data()?.accountStatus === 'suspended') {
    throw new HttpsError('permission-denied', 'আপনার অ্যাকাউন্টটি ব্লক করা হয়েছে।');
  }
  if (settingsSnap.data()?.maintenanceMode === true) {
    throw new HttpsError('unavailable', 'প্ল্যাটফর্ম বর্তমানে মেইনটেন্যান্স মোডে আছে।');
  }
  if (!adSnap.exists) {
    throw new HttpsError('not-found', 'বিজ্ঞাপনটি পাওয়া যায়নি।');
  }

  const ad = adSnap.data()!;
  if (ad.status !== 'active') {
    throw new HttpsError('failed-precondition', 'এই বিজ্ঞাপনটি বর্তমানে সক্রিয় নয়।');
  }
  if (Number(ad.viewsCount ?? 0) >= Number(ad.maxViews ?? 0)) {
    throw new HttpsError('failed-precondition', 'বিজ্ঞাপনের মোট ভিউ সীমা পূর্ণ হয়ে গেছে।');
  }

  const walletData = walletSnap.data() || {};
  const globalDailyLimit = Number(settingsSnap.data()?.dailyAdLimitPerUser ?? 30);
  const watchedToday = walletData.lastAdDate === todayKey ? Number(walletData.dailyAdsWatched ?? 0) : 0;
  if (watchedToday >= globalDailyLimit) {
    throw new HttpsError('resource-exhausted', 'আজকের দৈনিক বিজ্ঞাপন দেখার সীমা পূর্ণ হয়েছে।');
  }

  const perAdDailyLimit = Number(ad.dailyLimit ?? 10);
  const todayStartMs = new Date(`${todayKey}T00:00:00+06:00`).getTime();
  const completedTodayForAd = todayAdCompletionsSnap.docs.filter((d) => {
    const ts = d.data().completedAt;
    return ts instanceof Timestamp && ts.toMillis() >= todayStartMs;
  }).length;

  if (completedTodayForAd >= perAdDailyLimit) {
    throw new HttpsError(
      'resource-exhausted',
      'এই বিজ্ঞাপনের জন্য আপনার আজকের দৈনিক সীমা পূর্ণ হয়ে গেছে।'
    );
  }

  // Reuse an active non-expired pending session to prevent duplicate session flooding
  if (!existingPendingSnap.empty) {
    const existingDoc = existingPendingSnap.docs[0];
    const existingData = existingDoc.data();
    const expMs =
      existingData.expiresAt instanceof Timestamp ? existingData.expiresAt.toMillis() : 0;
    if (expMs > Date.now() + 15000) {
      return {
        ok: true,
        message: 'বিদ্যমান পেন্ডিং বিজ্ঞাপন সেশন চালু হয়েছে।',
        data: {
          sessionId: existingDoc.id,
          nonce: String(existingData.nonce || ''),
          requiredDurationSec: Number(existingData.requiredDurationSec ?? ad.durationSec ?? 30),
          provider: String(existingData.provider || ad.adProvider || 'google_admob'),
          adUnitId: String(existingData.adUnitId || ad.adUnitId || ''),
        },
      };
    } else {
      await existingDoc.ref.update({ status: 'expired' });
    }
  }

  const requiredDurationSec = Math.max(5, Math.min(600, Number(ad.durationSec ?? 30)));
  const nonce = crypto.randomBytes(16).toString('hex');
  const provider = String(ad.adProvider || 'google_admob');
  const adUnitId = String(ad.adUnitId || '');
  const sessionRef = db.collection('ad_sessions').doc();
  const expiresAt = Timestamp.fromMillis(Date.now() + Math.max(requiredDurationSec * 4, 300) * 1000);

  await sessionRef.set({
    userId: auth.uid,
    adId,
    adTitle: String(ad.title || 'Advertisement').slice(0, 160),
    provider,
    adUnitId: adUnitId.slice(0, 160),
    reward: Number(ad.reward ?? 0),
    requiredDurationSec,
    nonce,
    status: 'pending',
    startedAt: FieldValue.serverTimestamp(),
    expiresAt,
  });

  return {
    ok: true,
    message: 'সার্ভার বিজ্ঞাপন সেশন তৈরি হয়েছে। রিওয়ার্ডেড অ্যাড প্রোভাইডার SSV ভেরিফিকেশনের পর ব্যালেন্স যুক্ত হবে।',
    data: {
      sessionId: sessionRef.id,
      nonce,
      requiredDurationSec,
      provider,
      adUnitId,
    },
  };
});

/**
 * 1B. Rewarded Ad Provider Server-Side Verification (SSV) HTTP Callback
 * Legitimate rewarded ad networks (Google AdMob SSV, Unity Ads, AppLovin, etc.)
 * invoke this server endpoint with a signed transaction payload.
 */
export const rewardedAdSsvCallback = onRequest(async (req, res) => {
  try {
    const source = req.method === 'POST' ? (req.body || {}) : req.query;
    const sessionId = String(source.custom_data || source.session_id || '').trim();
    const userId = String(source.user_id || '').trim();
    const transactionId = String(source.transaction_id || '').trim();
    const signature = String(source.signature || req.headers['x-ad-ssv-signature'] || '').trim();

    if (!sessionId || !userId || !transactionId || !signature) {
      res.status(400).json({ ok: false, error: 'Missing required SSV verification parameters.' });
      return;
    }

    const secret = process.env.AD_SSV_SIGNING_SECRET || '';
    if (!secret) {
      res.status(503).json({
        ok: false,
        error: 'AD_SSV_SIGNING_SECRET is not configured on the server.',
      });
      return;
    }

    const payloadToSign = `${sessionId}:${userId}:${transactionId}`;
    if (!verifyHmacSignature(secret, payloadToSign, signature)) {
      res.status(403).json({ ok: false, error: 'Invalid SSV provider signature.' });
      return;
    }

    const result = await settleVerifiedAdSession({
      sessionId,
      userId,
      providerTransactionId: transactionId,
    });

    res.status(200).json({
      ok: true,
      alreadyCredited: result.alreadyCredited,
      reward: result.reward,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SSV verification failed.';
    res.status(400).json({ ok: false, error: message });
  }
});

/**
 * 1C. Verify Ad Session Callable — Strictly requires provider-signed SSV token.
 * Finishing a client-side countdown timer alone is ALWAYS rejected.
 */
export const verifyAdSession = onCall(async (request) => {
  const auth = requireAuth(request);
  const sessionId = String(request.data?.sessionId || '').trim();
  const providerTransactionId = String(request.data?.providerTransactionId || '').trim();
  const providerSignature = String(request.data?.providerSignature || '').trim();

  if (!sessionId || !/^[a-zA-Z0-9_-]{1,128}$/.test(sessionId)) {
    throw new HttpsError('invalid-argument', 'Valid sessionId is required.');
  }

  const sessionSnap = await db.collection('ad_sessions').doc(sessionId).get();
  if (!sessionSnap.exists) {
    throw new HttpsError('not-found', 'Ad session not found.');
  }
  const sessionData = sessionSnap.data()!;
  if (sessionData.userId !== auth.uid) {
    throw new HttpsError('permission-denied', 'You do not own this ad session.');
  }

  // If the SSV webhook already verified this session, return verified status cleanly
  if (sessionData.status === 'verified') {
    return {
      ok: true,
      message: 'বিজ্ঞাপন রিওয়ার্ড প্রোভাইডার SSV দ্বারা ভেরিফাই ও ক্রেডিট হয়েছে।',
      data: {
        status: 'verified',
        reward: Number(sessionData.reward ?? 0),
      },
    };
  }

  // Reject unverified client timer completions
  if (!providerTransactionId || !providerSignature) {
    throw new HttpsError(
      'failed-precondition',
      'শুধুমাত্র কাউন্টডাউন শেষ হলে রিওয়ার্ড দেওয়া হয় না। রিওয়ার্ডেড অ্যাড প্রোভাইডারের সার্ভার-সাইড ভেরিফিকেশন (SSV) কলব্যাকের জন্য সেশনটি পেন্ডিং রয়েছে।'
    );
  }

  const secret = process.env.AD_SSV_SIGNING_SECRET || '';
  if (!secret) {
    throw new HttpsError(
      'failed-precondition',
      'AD_SSV_SIGNING_SECRET সার্ভার কনফিগার করা হয়নি। প্রোভাইডার SSV সিক্রেট সেট করুন।'
    );
  }

  const payloadToSign = `${sessionId}:${auth.uid}:${providerTransactionId}`;
  if (!verifyHmacSignature(secret, payloadToSign, providerSignature)) {
    throw new HttpsError('permission-denied', 'অবৈধ প্রোভাইডার SSV সিগনেচার।');
  }

  const settled = await settleVerifiedAdSession({
    sessionId,
    userId: auth.uid,
    providerTransactionId,
  });

  return {
    ok: true,
    message: settled.alreadyCredited
      ? 'এই সেশনের রিওয়ার্ড ইতিমধ্যেই যুক্ত করা হয়েছে।'
      : 'প্রোভাইডার SSV ভেরিফিকেশন সফল হয়েছে এবং রিওয়ার্ড ওয়ালেটে যুক্ত হয়েছে।',
    data: {
      status: 'verified',
      reward: settled.reward,
    },
  };
});

/**
 * 2A. Start Survey Session — Creates server-tracked pending survey record & blocks duplicates
 */
export const startSurveySession = onCall(async (request) => {
  const auth = requireAuth(request);
  const surveyId = String(request.data?.surveyId || '').trim();
  if (!surveyId || !/^[a-zA-Z0-9_-]{1,128}$/.test(surveyId)) {
    throw new HttpsError('invalid-argument', 'Valid surveyId is required.');
  }

  const userRef = db.collection('users').doc(auth.uid);
  const surveyRef = db.collection('surveys').doc(surveyId);
  const settingsRef = db.collection('settings').doc('platform');
  const completionId = `${auth.uid}_${surveyId}`;
  const completionRef = db.collection('survey_completions').doc(completionId);

  const result = await db.runTransaction(async (tx) => {
    const [userSnap, surveySnap, settingsSnap, existingSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(surveyRef),
      tx.get(settingsRef),
      tx.get(completionRef),
    ]);

    if (userSnap.exists && userSnap.data()?.accountStatus === 'suspended') {
      throw new HttpsError('permission-denied', 'আপনার অ্যাকাউন্টটি ব্লক করা হয়েছে।');
    }
    if (settingsSnap.data()?.maintenanceMode === true) {
      throw new HttpsError('unavailable', 'প্ল্যাটফর্ম বর্তমানে মেইনটেন্যান্স মোডে আছে।');
    }
    if (!surveySnap.exists) {
      throw new HttpsError('not-found', 'সার্ভেটি পাওয়া যায়নি।');
    }

    const survey = surveySnap.data()!;
    if (survey.status !== 'active') {
      throw new HttpsError('failed-precondition', 'এই সার্ভেটি বর্তমানে চালু নেই।');
    }

    if (existingSnap.exists) {
      const existingData = existingSnap.data()!;
      if (existingData.status === 'completed') {
        throw new HttpsError('already-exists', 'আপনি ইতিমধ্যেই এই সার্ভেটি সম্পন্ন করেছেন।');
      }
      return {
        completionId,
        status: String(existingData.status || 'pending'),
        provider: String(survey.provider || 'direct_verified'),
        surveyUrl: String(survey.surveyUrl || ''),
      };
    }

    const userName = String(userSnap.data()?.name || 'User');
    tx.set(completionRef, {
      userId: auth.uid,
      userName,
      surveyId,
      surveyTitle: String(survey.title || ''),
      status: 'pending',
      provider: String(survey.provider || 'direct_verified'),
      rewardCredited: 0,
      startedAt: FieldValue.serverTimestamp(),
    });

    return {
      completionId,
      status: 'pending',
      provider: String(survey.provider || 'direct_verified'),
      surveyUrl: String(survey.surveyUrl || ''),
    };
  });

  return {
    ok: true,
    message: 'সার্ভে সেশন শুরু হয়েছে।',
    data: result,
  };
});

/**
 * Shared atomic survey completion credit helper
 */
async function settleSurveyCompletion(params: {
  userId: string;
  surveyId: string;
  providerTransactionId?: string;
  verifiedByExternalCallback: boolean;
  answers?: Record<string, string>;
}): Promise<{ reward: number; alreadyCredited: boolean }> {
  const { userId, surveyId, providerTransactionId, verifiedByExternalCallback, answers } = params;
  const userRef = db.collection('users').doc(userId);
  const surveyRef = db.collection('surveys').doc(surveyId);
  const settingsRef = db.collection('settings').doc('platform');
  const completionId = `${userId}_${surveyId}`;
  const completionRef = db.collection('survey_completions').doc(completionId);
  const walletRef = db.collection('wallets').doc(userId);
  const todayKey = getDhakaDayKey();

  return db.runTransaction(async (tx) => {
    const [userSnap, surveySnap, settingsSnap, completionSnap, walletSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(surveyRef),
      tx.get(settingsRef),
      tx.get(completionRef),
      tx.get(walletRef),
    ]);

    if (userSnap.exists && userSnap.data()?.accountStatus === 'suspended') {
      throw new HttpsError('permission-denied', 'Account is blocked.');
    }
    if (settingsSnap.data()?.maintenanceMode === true) {
      throw new HttpsError('unavailable', 'Platform is currently in maintenance mode.');
    }
    if (!surveySnap.exists) {
      throw new HttpsError('not-found', 'Survey not found.');
    }

    if (completionSnap.exists && completionSnap.data()?.status === 'completed') {
      if (verifiedByExternalCallback) {
        return {
          reward: Number(completionSnap.data()?.rewardCredited ?? 0),
          alreadyCredited: true,
        };
      }
      throw new HttpsError('already-exists', 'আপনি ইতিমধ্যেই এই সার্ভের রিওয়ার্ড সংগ্রহ করেছেন।');
    }

    const survey = surveySnap.data()!;
    if (survey.status !== 'active') {
      throw new HttpsError('failed-precondition', 'Survey is paused.');
    }

    const hasExternalLink = Boolean(survey.surveyUrl && String(survey.surveyUrl).trim().length > 0);
    if (hasExternalLink && !verifiedByExternalCallback) {
      throw new HttpsError(
        'failed-precondition',
        'এক্সটার্নাল সার্ভে প্রোভাইডার কলব্যাক ছাড়া এই সার্ভের রিওয়ার্ড প্রদান করা হয় না।'
      );
    }

    if (!verifiedByExternalCallback) {
      if (!completionSnap.exists || completionSnap.data()?.status !== 'pending') {
        throw new HttpsError(
          'failed-precondition',
          'বৈধ সার্ভে সেশন শুরু না করে উত্তর জমা দেওয়া যাবে না।'
        );
      }
      const questions = Array.isArray(survey.sampleQuestions) ? survey.sampleQuestions : [];
      if (questions.length === 0) {
        throw new HttpsError('failed-precondition', 'Survey has no verifiable questions.');
      }
      for (const q of questions) {
        const selected = answers?.[String(q.id)];
        if (!selected || !Array.isArray(q.options) || !q.options.includes(selected)) {
          throw new HttpsError(
            'invalid-argument',
            'সার্ভের সকল প্রশ্নের বৈধ উত্তর প্রদান করা বাধ্যতামূলক।'
          );
        }
      }
    }

    const rewardAmount = Number(survey.reward ?? 0);
    if (!Number.isFinite(rewardAmount) || rewardAmount <= 0) {
      throw new HttpsError('failed-precondition', 'Invalid survey reward configuration.');
    }

    const userName = String(userSnap.data()?.name || 'User');
    const walletData = walletSnap.data() || {};
    const sameDay = walletData.lastAdDate === todayKey;
    const txRef = db.collection('transactions').doc(`tx_srv_${completionId}`);

    tx.set(
      completionRef,
      {
        userId,
        userName,
        surveyId,
        surveyTitle: String(survey.title || ''),
        status: 'completed',
        provider: String(survey.provider || 'direct_verified'),
        ...(providerTransactionId
          ? { providerTransactionId: providerTransactionId.slice(0, 160) }
          : {}),
        rewardCredited: rewardAmount,
        completedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(txRef, {
      userId,
      userName,
      title: `সার্ভে সম্পন্ন বোনাস — ${String(survey.title || '')}`,
      description: `ভেরিফায়েড সার্ভে (${String(survey.title || surveyId)}) সম্পন্ন হওয়ায় রিওয়ার্ড ক্রেডিট হয়েছে।`,
      type: 'survey',
      method: 'System',
      amount: rewardAmount,
      isCredit: true,
      status: 'completed',
      reference: providerTransactionId || completionId,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.update(surveyRef, {
      completions: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      walletRef,
      {
        userId,
        availableBalance: FieldValue.increment(rewardAmount),
        totalEarnings: FieldValue.increment(rewardAmount),
        todayEarnings: sameDay
          ? FieldValue.increment(rewardAmount)
          : FieldValue.increment(rewardAmount),
        surveyEarnings: FieldValue.increment(rewardAmount),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { reward: rewardAmount, alreadyCredited: false };
  }).then(async (settled) => {
    if (!settled.alreadyCredited && settled.reward > 0) {
      try {
        await evaluateAndCreditReferralReward(userId, {
          commissionSource: {
            amount: settled.reward,
            sourceTxId: `tx_srv_${completionId}`,
            label: 'সার্ভে',
          },
        });
      } catch (refErr) {
        console.error('Referral commission after survey settlement failed:', refErr);
      }
    }
    return settled;
  });
}

/**
 * 2B. Submit Internal Structured Survey Completion — Server-validated & duplicate-proof
 */
export const submitSurveyCompletion = onCall(async (request) => {
  const auth = requireAuth(request);
  const surveyId = String(request.data?.surveyId || '').trim();
  const answers = (request.data?.answers ?? {}) as Record<string, string>;

  if (!surveyId || !/^[a-zA-Z0-9_-]{1,128}$/.test(surveyId)) {
    throw new HttpsError('invalid-argument', 'Valid surveyId is required.');
  }

  const settled = await settleSurveyCompletion({
    userId: auth.uid,
    surveyId,
    verifiedByExternalCallback: false,
    answers,
  });

  return {
    ok: true,
    message: 'সার্ভে যাচাই সম্পন্ন হয়েছে এবং রিওয়ার্ড ওয়ালেটে যুক্ত হয়েছে।',
    data: { reward: settled.reward },
  };
});

/**
 * 2C. Trusted Survey Provider S2S Postback HTTP Endpoint
 */
export const surveyProviderPostback = onRequest(async (req, res) => {
  try {
    const source = req.method === 'POST' ? (req.body || {}) : req.query;
    const userId = String(source.user_id || source.uid || '').trim();
    const surveyId = String(source.survey_id || '').trim();
    const transactionId = String(source.transaction_id || source.tx_id || '').trim();
    const signature = String(source.signature || req.headers['x-survey-signature'] || '').trim();

    if (!userId || !surveyId || !transactionId || !signature) {
      res.status(400).json({ ok: false, error: 'Missing required survey postback fields.' });
      return;
    }

    const secret = process.env.SURVEY_POSTBACK_SECRET || '';
    if (!secret) {
      res.status(503).json({
        ok: false,
        error: 'SURVEY_POSTBACK_SECRET is not configured on the server.',
      });
      return;
    }

    const payloadToSign = `${userId}:${surveyId}:${transactionId}`;
    if (!verifyHmacSignature(secret, payloadToSign, signature)) {
      res.status(403).json({ ok: false, error: 'Invalid survey provider signature.' });
      return;
    }

    const settled = await settleSurveyCompletion({
      userId,
      surveyId,
      providerTransactionId: transactionId,
      verifiedByExternalCallback: true,
    });

    res.status(200).json({
      ok: true,
      alreadyCredited: settled.alreadyCredited,
      reward: settled.reward,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Survey callback verification failed.';
    res.status(400).json({ ok: false, error: message });
  }
});

/**
 * 3. Claim Daily Bonus — Deterministic {uid}_{YYYY-MM-DD} lock & server-time consecutive streak
 */
export const claimDailyBonus = onCall(async (request) => {
  const auth = requireAuth(request);
  const now = new Date();
  const todayKey = getDhakaDayKey(now);
  const yesterdayKey = getPreviousDhakaDayKey(now);

  const userRef = db.collection('users').doc(auth.uid);
  const walletRef = db.collection('wallets').doc(auth.uid);
  const settingsRef = db.collection('settings').doc('platform');
  const todayClaimRef = db.collection('daily_bonus_claims').doc(`${auth.uid}_${todayKey}`);
  const yesterdayClaimRef = db.collection('daily_bonus_claims').doc(`${auth.uid}_${yesterdayKey}`);

  const result = await db.runTransaction(async (tx) => {
    const [userSnap, walletSnap, settingsSnap, todayClaimSnap, yesterdayClaimSnap] =
      await Promise.all([
        tx.get(userRef),
        tx.get(walletRef),
        tx.get(settingsRef),
        tx.get(todayClaimRef),
        tx.get(yesterdayClaimRef),
      ]);

    if (userSnap.exists && userSnap.data()?.accountStatus === 'suspended') {
      throw new HttpsError('permission-denied', 'আপনার অ্যাকাউন্টটি ব্লক করা হয়েছে।');
    }

    const settings = settingsSnap.data() || {};
    if (settings.maintenanceMode === true) {
      throw new HttpsError('unavailable', 'প্ল্যাটফর্ম বর্তমানে মেইনটেন্যান্স মোডে আছে।');
    }
    if (settings.dailyBonusEnabled === false) {
      throw new HttpsError('failed-precondition', 'দৈনিক বোনাস বর্তমানে অ্যাডমিন দ্বারা বন্ধ রাখা হয়েছে।');
    }

    if (todayClaimSnap.exists) {
      throw new HttpsError('already-exists', 'আপনি আজকের দৈনিক বোনাস ইতিমধ্যেই সংগ্রহ করেছেন।');
    }

    const walletData = walletSnap.data() || {};
    const prevStreak = Number(walletData.currentStreak ?? 0);
    const claimedYesterday = yesterdayClaimSnap.exists || walletData.lastBonusDate === yesterdayKey;

    const nextStreak = claimedYesterday ? (prevStreak % 7) + 1 : 1;

    const configuredSchedule =
      Array.isArray(settings.dailyBonusStreakRewards) && settings.dailyBonusStreakRewards.length === 7
        ? settings.dailyBonusStreakRewards.map((v: unknown) => Math.max(0, Number(v) || 0))
        : DEFAULT_BONUS_SCHEDULE;

    const baseFallback = Math.max(0, Number(settings.dailyBonusBaseReward ?? 5));
    const rewardAmount = configuredSchedule[nextStreak - 1] ?? baseFallback;
    if (rewardAmount <= 0) {
      throw new HttpsError('failed-precondition', 'Invalid daily bonus reward configuration.');
    }

    const userName = String(userSnap.data()?.name || 'User');
    const txRef = db.collection('transactions').doc();

    tx.set(todayClaimRef, {
      userId: auth.uid,
      dayKey: todayKey,
      streakDay: nextStreak,
      rewardAmount,
      claimedAt: FieldValue.serverTimestamp(),
    });

    tx.set(txRef, {
      userId: auth.uid,
      userName,
      title: `দৈনিক চেক-ইন বোনাস (দিন ${nextStreak})`,
      type: 'bonus',
      method: 'System',
      amount: rewardAmount,
      isCredit: true,
      status: 'completed',
      reference: `BONUS-${todayKey}-D${nextStreak}`,
      createdAt: FieldValue.serverTimestamp(),
    });

    const sameDay = walletData.lastAdDate === todayKey || walletData.lastBonusDate === todayKey;

    tx.set(
      walletRef,
      {
        userId: auth.uid,
        availableBalance: FieldValue.increment(rewardAmount),
        totalEarnings: FieldValue.increment(rewardAmount),
        todayEarnings: sameDay ? FieldValue.increment(rewardAmount) : rewardAmount,
        bonusEarnings: FieldValue.increment(rewardAmount),
        currentStreak: nextStreak,
        lastBonusDate: todayKey,
        lastBonusClaimedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { reward: rewardAmount, streak: nextStreak, dayKey: todayKey };
  });

  return {
    ok: true,
    message: `দিন ${result.streak}-এর দৈনিক বোনাস ৳${result.reward} ওয়ালেটে যুক্ত হয়েছে।`,
    data: result,
  };
});

/**
 * 4. Request Withdrawal — Idempotent, server-side balance validation, fee calculation, and atomic reserve
 */
export const requestWithdrawal = onCall(async (request) => {
  const auth = requireAuth(request);
  const method = String(request.data?.method || '').trim();
  const accountNumber = String(request.data?.accountNumber || '').trim();
  const amount = Number(request.data?.amount || 0);
  const rawIdempotencyKey = String(request.data?.idempotencyKey || '').trim();

  if (!['bKash', 'Nagad', 'Rocket'].includes(method)) {
    throw new HttpsError('invalid-argument', 'Supported payment methods are bKash, Nagad, and Rocket.');
  }

  const validPhoneRegex = method === 'Rocket' ? /^01[3-9]\d{8,9}$/ : /^01[3-9]\d{8}$/;
  if (!validPhoneRegex.test(accountNumber)) {
    throw new HttpsError(
      'invalid-argument',
      method === 'Rocket'
        ? 'Valid 11 or 12-digit Rocket account number is required.'
        : 'Valid 11-digit BD mobile number is required.'
    );
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpsError('invalid-argument', 'Withdrawal amount must be greater than zero.');
  }
  if (!rawIdempotencyKey || !/^[a-zA-Z0-9_-]{8,80}$/.test(rawIdempotencyKey)) {
    throw new HttpsError('invalid-argument', 'A valid idempotencyKey is required to prevent duplicate requests.');
  }

  const requestId = `WDR_${auth.uid.slice(0, 8)}_${rawIdempotencyKey.slice(0, 32)}`;
  const userRef = db.collection('users').doc(auth.uid);
  const walletRef = db.collection('wallets').doc(auth.uid);
  const settingsRef = db.collection('settings').doc('platform');
  const reqRef = db.collection('withdrawal_requests').doc(requestId);
  const txRef = db.collection('transactions').doc(`tx_wdr_${requestId}`);

  // Prevent rapid duplicate pending withdrawals with same method, account, and amount
  const duplicatePendingSnap = await db
    .collection('withdrawal_requests')
    .where('userId', '==', auth.uid)
    .where('status', '==', 'pending')
    .limit(5)
    .get();

  const hasMatchingPending = duplicatePendingSnap.docs.some((d) => {
    const data = d.data();
    const createdMs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
    return (
      data.method === method &&
      data.accountNumber === accountNumber &&
      Number(data.amount) === amount &&
      Date.now() - createdMs < 2 * 60 * 1000
    );
  });
  if (hasMatchingPending) {
    throw new HttpsError(
      'already-exists',
      'একই নম্বর ও পরিমাণে একটি পেন্ডিং উইথড্র রিকোয়েস্ট ইতিমধ্যেই জমা রয়েছে। অনুগ্রহ করে অপেক্ষা করুন।'
    );
  }

  const outcome = await db.runTransaction(async (tx) => {
    const [existingReqSnap, userSnap, walletSnap, settingsSnap] = await Promise.all([
      tx.get(reqRef),
      tx.get(userRef),
      tx.get(walletRef),
      tx.get(settingsRef),
    ]);

    if (existingReqSnap.exists) {
      throw new HttpsError(
        'already-exists',
        'এই উইথড্র রিকোয়েস্টটি ইতিমধ্যেই জমা হয়েছে (ডুপ্লিকেট রিকোয়েস্ট ব্লক করা হয়েছে)।'
      );
    }

    if (!userSnap.exists || !walletSnap.exists) {
      throw new HttpsError('failed-precondition', 'User wallet not found.');
    }
    if (userSnap.data()?.accountStatus === 'suspended') {
      throw new HttpsError('permission-denied', 'Account is blocked from withdrawals.');
    }

    const settings = settingsSnap.data() || {};
    if (settings.maintenanceMode === true) {
      throw new HttpsError('unavailable', 'Withdrawals are paused during maintenance mode.');
    }
    if (settings.methodsEnabled && settings.methodsEnabled[method] === false) {
      throw new HttpsError('failed-precondition', `${method} payouts are currently disabled by admin.`);
    }

    const minAmount = Number(settings.minWithdrawAmount ?? 200);
    const maxAmount = Number(settings.maxWithdrawAmount ?? 25000);
    const feePercent = Math.max(0, Math.min(50, Number(settings.withdrawFeePercent ?? 2)));

    if (amount < minAmount || amount > maxAmount) {
      throw new HttpsError(
        'failed-precondition',
        `Withdrawal amount must be between ৳${minAmount} and ৳${maxAmount}.`
      );
    }

    const availableBalance = Number(walletSnap.data()?.availableBalance ?? 0);
    if (availableBalance < amount) {
      throw new HttpsError('failed-precondition', 'Insufficient available balance.');
    }

    const fee = Number(((amount * feePercent) / 100).toFixed(2));
    const netAmount = Number((amount - fee).toFixed(2));
    const userData = userSnap.data()!;

    tx.set(reqRef, {
      userId: auth.uid,
      userName: String(userData.name || 'User'),
      userPhone: String(userData.phone || ''),
      method,
      accountNumber,
      amount,
      fee,
      netAmount,
      status: 'pending',
      idempotencyKey: rawIdempotencyKey,
      refunded: false,
      settled: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(txRef, {
      userId: auth.uid,
      userName: String(userData.name || 'User'),
      title: `${method} উইথড্র রিকোয়েস্ট (${accountNumber})`,
      description: `${method} নম্বর ${accountNumber}-এ ৳${amount} উইথড্র রিকোয়েস্ট (ফি ৳${fee}, নেট ৳${netAmount})। ব্যালেন্স রিজার্ভ করা হয়েছে।`,
      type: 'withdraw',
      method,
      amount,
      isCredit: false,
      status: 'pending',
      reference: requestId,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.update(walletRef, {
      availableBalance: FieldValue.increment(-amount),
      pendingWithdrawalAmount: FieldValue.increment(amount),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { requestId, fee, netAmount };
  });

  return {
    ok: true,
    message: 'উইথড্র রিকোয়েস্ট জমা হয়েছে এবং পরিমাণটি ওয়ালেট থেকে নিরাপদে রিজার্ভ করা হয়েছে।',
    data: outcome,
  };
});

/**
 * 5. Review Withdrawal Request — Admin verified atomic approval, paid settlement, or exact-once refund
 */
export const reviewWithdrawalRequest = onCall(async (request) => {
  const adminAuth = await requireAdminAsync(request);
  const requestId = String(request.data?.requestId || '').trim();
  const nextStatus = String(request.data?.status || '');
  const note = String(request.data?.note || '').trim().slice(0, 300);
  const transactionReference = String(request.data?.transactionReference || '').trim().slice(0, 100);

  if (!requestId || !/^[a-zA-Z0-9_-]{1,128}$/.test(requestId)) {
    throw new HttpsError('invalid-argument', 'Valid requestId is required.');
  }
  if (!['approved', 'paid', 'rejected'].includes(nextStatus)) {
    throw new HttpsError('invalid-argument', 'Status must be approved, paid, or rejected.');
  }
  if (nextStatus === 'paid' && !transactionReference) {
    throw new HttpsError(
      'invalid-argument',
      'Payment transaction reference (TrxID) is required before marking a withdrawal as paid.'
    );
  }

  const reqRef = db.collection('withdrawal_requests').doc(requestId);
  const origTxRef = db.collection('transactions').doc(`tx_wdr_${requestId}`);
  const refundTxRef = db.collection('transactions').doc(`tx_wdr_refund_${requestId}`);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(reqRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Withdrawal request not found.');

    const data = snap.data()!;
    const currentStatus = String(data.status || 'pending');
    const userId = String(data.userId || '');
    const userName = String(data.userName || 'User');
    const method = String(data.method || 'bKash');
    const accountNumber = String(data.accountNumber || '');
    const amount = Number(data.amount ?? 0);

    if (nextStatus === 'approved' && currentStatus !== 'pending') {
      throw new HttpsError('failed-precondition', 'Only pending requests can be approved.');
    }
    if (nextStatus === 'paid') {
      if (currentStatus !== 'approved') {
        throw new HttpsError('failed-precondition', 'Only approved requests can be marked as paid.');
      }
      if (data.settled === true) {
        throw new HttpsError('already-exists', 'This withdrawal has already been settled as paid.');
      }
    }
    if (nextStatus === 'rejected') {
      if (!['pending', 'approved'].includes(currentStatus)) {
        throw new HttpsError('failed-precondition', 'Paid or already rejected requests cannot be rejected.');
      }
      if (data.refunded === true) {
        throw new HttpsError('already-exists', 'Reserved withdrawal funds were already refunded.');
      }
    }

    const walletRef = db.collection('wallets').doc(userId);
    const [walletSnap, origTxSnap, refundTxSnap] = await Promise.all([
      tx.get(walletRef),
      tx.get(origTxRef),
      tx.get(refundTxRef),
    ]);

    const currentPending = Number(walletSnap.data()?.pendingWithdrawalAmount ?? 0);
    const nextPending = Number(Math.max(0, currentPending - amount).toFixed(2));

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      note,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (transactionReference) {
      updatePayload.transactionReference = transactionReference;
    }
    if (nextStatus === 'paid') {
      updatePayload.settled = true;
      updatePayload.paidAt = FieldValue.serverTimestamp();
    }
    if (nextStatus === 'rejected') {
      updatePayload.refunded = true;
      updatePayload.refundedAt = FieldValue.serverTimestamp();
    }

    tx.update(reqRef, updatePayload);

    if (nextStatus === 'paid') {
      tx.update(walletRef, {
        pendingWithdrawalAmount: nextPending,
        totalWithdrawals: FieldValue.increment(amount),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (origTxSnap.exists) {
        tx.update(origTxRef, {
          status: 'completed',
          reference: transactionReference,
          description: `${method} (${accountNumber}) পেমেন্ট সম্পন্ন হয়েছে। রেফারেন্স: ${transactionReference}`,
        });
      }
    } else if (nextStatus === 'rejected') {
      if (refundTxSnap.exists) {
        throw new HttpsError('already-exists', 'Refund ledger entry already exists for this request.');
      }
      tx.update(walletRef, {
        pendingWithdrawalAmount: nextPending,
        availableBalance: FieldValue.increment(amount),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (origTxSnap.exists) {
        tx.update(origTxRef, {
          status: 'rejected',
          description: `উইথড্র রিকোয়েস্ট বাতিল করা হয়েছে।${note ? ` কারণ: ${note}` : ''}`,
        });
      }
      tx.set(refundTxRef, {
        userId,
        userName,
        title: `উইথড্র বাতিল রিফান্ড (${method})`,
        description: `রিকোয়েস্ট ${requestId} বাতিল হওয়ায় রিজার্ভকৃত ৳${amount} মূল ব্যালেন্সে ফেরত দেওয়া হয়েছে।${note ? ` নোট: ${note}` : ''}`,
        type: 'withdraw',
        method,
        amount,
        isCredit: true,
        status: 'completed',
        reference: `REFUND-${requestId}`,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    const notifTitle =
      nextStatus === 'approved'
        ? 'উইথড্র রিকোয়েস্ট অনুমোদিত'
        : nextStatus === 'paid'
          ? 'উইথড্র পেমেন্ট সম্পন্ন হয়েছে'
          : 'উইথড্র রিকোয়েস্ট বাতিল ও রিফান্ড';

    const notifMsg =
      nextStatus === 'approved'
        ? `আপনার ৳${amount} (${method}) উইথড্র রিকোয়েস্ট অনুমোদিত হয়েছে এবং পেমেন্টের জন্য প্রক্রিয়াধীন।`
        : nextStatus === 'paid'
          ? `আপনার ৳${amount} (${method}) পেমেন্ট পাঠানো হয়েছে। TrxID: ${transactionReference}`
          : `আপনার ৳${amount} উইথড্র রিকোয়েস্ট বাতিল হয়ে মূল ব্যালেন্সে ফেরত এসেছে।${note ? ` (${note})` : ''}`;

    const notifRef = db.collection('notifications').doc();
    tx.set(notifRef, {
      userId,
      title: notifTitle,
      message: notifMsg,
      category: 'withdraw',
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  // Backwards-compatible transaction sync for legacy random-ID withdrawal transactions
  if (nextStatus === 'paid' || nextStatus === 'rejected') {
    const legacyTxSnap = await db
      .collection('transactions')
      .where('reference', '==', requestId)
      .limit(1)
      .get();
    if (!legacyTxSnap.empty && legacyTxSnap.docs[0].id !== `tx_wdr_${requestId}`) {
      await legacyTxSnap.docs[0].ref.update({
        status: nextStatus === 'paid' ? 'completed' : 'rejected',
      });
    }
  }

  await writeAdminLog({
    adminUid: adminAuth.uid,
    adminEmail: String(adminAuth.token.email || ''),
    action: `withdrawal_${nextStatus}`,
    targetType: 'withdrawal',
    targetId: requestId,
    details: `Marked withdrawal ${requestId} as ${nextStatus}${transactionReference ? ` (Ref: ${transactionReference})` : ''}${note ? ` — ${note}` : ''}`,
  });

  return { ok: true, message: `Withdrawal request marked as ${nextStatus}.` };
});

/**
 * 6. Submit Deposit Request — Records pending request only (NEVER auto-credits wallet)
 */
export const submitDepositRequest = onCall(async (request) => {
  const auth = requireAuth(request);
  const method = String(request.data?.method || '').trim();
  const amount = Number(request.data?.amount || 0);
  const paymentTransactionId = String(request.data?.paymentTransactionId || '')
    .trim()
    .toUpperCase();
  const paymentReference = String(request.data?.paymentReference || '').trim().slice(0, 120);
  const rawIdempotencyKey = String(request.data?.idempotencyKey || '').trim();

  if (!['bKash', 'Nagad', 'Rocket'].includes(method)) {
    throw new HttpsError('invalid-argument', 'Supported deposit methods are bKash, Nagad, and Rocket.');
  }
  if (!Number.isFinite(amount) || amount < 50 || amount > 100000) {
    throw new HttpsError('invalid-argument', 'Deposit amount must be between ৳50 and ৳100,000.');
  }
  if (!/^[A-Z0-9_-]{6,64}$/.test(paymentTransactionId)) {
    throw new HttpsError(
      'invalid-argument',
      'Valid payment transaction ID (6–64 alphanumeric characters) is required.'
    );
  }
  if (paymentReference.length < 3) {
    throw new HttpsError('invalid-argument', 'Please enter your sender number or payment reference.');
  }
  if (!rawIdempotencyKey || !/^[a-zA-Z0-9_-]{8,80}$/.test(rawIdempotencyKey)) {
    throw new HttpsError('invalid-argument', 'Valid idempotencyKey is required.');
  }

  const depositId = `DEP_${auth.uid.slice(0, 8)}_${rawIdempotencyKey.slice(0, 32)}`;
  const trxLockId = `${method}_${paymentTransactionId}`;
  const userRef = db.collection('users').doc(auth.uid);
  const settingsRef = db.collection('settings').doc('platform');
  const depositRef = db.collection('deposit_requests').doc(depositId);
  const lockRef = db.collection('deposit_trx_locks').doc(trxLockId);
  const txRef = db.collection('transactions').doc(`tx_dep_${depositId}`);

  await db.runTransaction(async (tx) => {
    const [userSnap, settingsSnap, existingDepositSnap, lockSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(settingsRef),
      tx.get(depositRef),
      tx.get(lockRef),
    ]);

    if (!userSnap.exists) {
      throw new HttpsError('failed-precondition', 'User profile not found.');
    }
    if (userSnap.data()?.accountStatus === 'suspended') {
      throw new HttpsError('permission-denied', 'Account is suspended.');
    }
    if (settingsSnap.data()?.maintenanceMode === true) {
      throw new HttpsError('unavailable', 'Deposits are paused during maintenance mode.');
    }
    if (existingDepositSnap.exists) {
      throw new HttpsError('already-exists', 'এই ডিপোজিট রিকোয়েস্টটি ইতিমধ্যেই জমা হয়েছে।');
    }
    if (lockSnap.exists && lockSnap.data()?.status !== 'rejected') {
      throw new HttpsError(
        'already-exists',
        'এই পেমেন্ট ট্রানজ্যাকশন আইডি (TrxID) ইতিমধ্যেই ব্যবহার করা হয়েছে।'
      );
    }

    const userData = userSnap.data()!;
    const userName = String(userData.name || 'User');

    tx.set(depositRef, {
      userId: auth.uid,
      userName,
      userPhone: String(userData.phone || ''),
      method,
      amount,
      paymentTransactionId,
      paymentReference,
      status: 'pending',
      credited: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(lockRef, {
      depositId,
      userId: auth.uid,
      method,
      paymentTransactionId,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(txRef, {
      userId: auth.uid,
      userName,
      title: `${method} ডিপোজিট রিকোয়েস্ট`,
      description: `TrxID: ${paymentTransactionId} · রেফারেন্স: ${paymentReference}। অ্যাডমিন যাচাইয়ের পর ব্যালেন্স যুক্ত হবে।`,
      type: 'deposit',
      method,
      amount,
      isCredit: true,
      status: 'pending',
      reference: paymentTransactionId,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return {
    ok: true,
    message:
      'ডিপোজিট রিকোয়েস্ট জমা হয়েছে। পেমেন্ট যাচাইয়ের (Admin Verification) পর আপনার ওয়ালেটে ব্যালেন্স যুক্ত হবে।',
    data: { depositId },
  };
});

/**
 * 7. Review Deposit Request — Admin manual verification & atomic exact-once wallet credit
 */
export const reviewDepositRequest = onCall(async (request) => {
  const adminAuth = await requireAdminAsync(request);
  const depositId = String(request.data?.depositId || '').trim();
  const nextStatus = String(request.data?.status || '');
  const adminNote = String(request.data?.adminNote || '').trim().slice(0, 300);

  if (!depositId || !/^[a-zA-Z0-9_-]{1,128}$/.test(depositId)) {
    throw new HttpsError('invalid-argument', 'Valid depositId is required.');
  }
  if (!['approved', 'rejected'].includes(nextStatus)) {
    throw new HttpsError('invalid-argument', 'Status must be approved or rejected.');
  }

  const depositRef = db.collection('deposit_requests').doc(depositId);
  const txRef = db.collection('transactions').doc(`tx_dep_${depositId}`);

  let summaryDetails = '';

  await db.runTransaction(async (tx) => {
    const depSnap = await tx.get(depositRef);
    if (!depSnap.exists) {
      throw new HttpsError('not-found', 'Deposit request not found.');
    }

    const data = depSnap.data()!;
    if (String(data.status) !== 'pending') {
      throw new HttpsError('failed-precondition', 'Only pending deposit requests can be reviewed.');
    }
    if (nextStatus === 'approved' && data.credited === true) {
      throw new HttpsError('already-exists', 'This deposit has already been credited.');
    }

    const userId = String(data.userId || '');
    const method = String(data.method || 'bKash');
    const amount = Number(data.amount ?? 0);
    const paymentTransactionId = String(data.paymentTransactionId || '');
    const lockRef = db.collection('deposit_trx_locks').doc(`${method}_${paymentTransactionId}`);
    const walletRef = db.collection('wallets').doc(userId);

    const [txSnap, lockSnap] = await Promise.all([tx.get(txRef), tx.get(lockRef)]);

    tx.update(depositRef, {
      status: nextStatus,
      credited: nextStatus === 'approved',
      adminNote,
      verifiedByAdminUid: adminAuth.uid,
      verifiedByAdminEmail: String(adminAuth.token.email || ''),
      verifiedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (lockSnap.exists) {
      tx.update(lockRef, { status: nextStatus });
    }

    if (nextStatus === 'approved') {
      tx.set(
        walletRef,
        {
          userId,
          availableBalance: FieldValue.increment(amount),
          totalDeposits: FieldValue.increment(amount),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      if (txSnap.exists) {
        tx.update(txRef, {
          status: 'completed',
          description: `${method} ডিপোজিট যাচাই ও অনুমোদিত (TrxID: ${paymentTransactionId})।${adminNote ? ` নোট: ${adminNote}` : ''}`,
        });
      }
    } else {
      if (txSnap.exists) {
        tx.update(txRef, {
          status: 'rejected',
          description: `${method} ডিপোজিট যাচাইয়ে বাতিল হয়েছে (TrxID: ${paymentTransactionId})।${adminNote ? ` কারণ: ${adminNote}` : ''}`,
        });
      }
    }

    const notifRef = db.collection('notifications').doc();
    tx.set(notifRef, {
      userId,
      title: nextStatus === 'approved' ? 'ডিপোজিট অনুমোদিত হয়েছে' : 'ডিপোজিট রিকোয়েস্ট বাতিল',
      message:
        nextStatus === 'approved'
          ? `আপনার ৳${amount} (${method}, TrxID: ${paymentTransactionId}) ডিপোজিট যাচাই সম্পন্ন হয়ে ওয়ালেটে যুক্ত হয়েছে।`
          : `আপনার ৳${amount} (${method}, TrxID: ${paymentTransactionId}) ডিপোজিট রিকোয়েস্ট বাতিল করা হয়েছে।${adminNote ? ` (${adminNote})` : ''}`,
      category: 'earning',
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });

    summaryDetails = `Deposit ${depositId} (${String(data.userName || userId)}, ${method} ৳${amount}, TrxID ${paymentTransactionId}) marked ${nextStatus}${adminNote ? ` — ${adminNote}` : ''}`;
  });

  await writeAdminLog({
    adminUid: adminAuth.uid,
    adminEmail: String(adminAuth.token.email || ''),
    action: `deposit_${nextStatus}`,
    targetType: 'deposit',
    targetId: depositId,
    details: summaryDetails,
  });

  return {
    ok: true,
    message:
      nextStatus === 'approved'
        ? 'Deposit verified and credited to user wallet.'
        : 'Deposit request rejected.',
  };
});

/**
 * 8. Register Referral Attribution — Anti-self-referral, one-time deterministic lock per referred user
 */
export const registerReferralAttribution = onCall(async (request) => {
  const auth = requireAuth(request);
  const normalizedCode = String(request.data?.referralCode || '')
    .trim()
    .toUpperCase();

  if (!normalizedCode || !/^[A-Z0-9_-]{4,32}$/.test(normalizedCode)) {
    throw new HttpsError('invalid-argument', 'সঠিক রেফারেল কোড প্রদান করুন।');
  }

  const referrerQuery = await db
    .collection('users')
    .where('referralCode', '==', normalizedCode)
    .limit(1)
    .get();

  if (referrerQuery.empty) {
    throw new HttpsError('not-found', 'এই রেফারেল কোডটি পাওয়া যায়নি।');
  }

  const referrerDoc = referrerQuery.docs[0];
  const referrerId = referrerDoc.id;
  const referrerData = referrerDoc.data();

  if (referrerId === auth.uid) {
    throw new HttpsError('failed-precondition', 'নিজের রেফারেল কোড নিজে ব্যবহার করা যাবে না।');
  }

  const referredUserRef = db.collection('users').doc(auth.uid);
  const referralRef = db.collection('referrals').doc(auth.uid);
  const referrerWalletRef = db.collection('wallets').doc(referrerId);
  const settingsRef = db.collection('settings').doc('platform');

  await db.runTransaction(async (tx) => {
    const [referredUserSnap, existingReferralSnap, settingsSnap] = await Promise.all([
      tx.get(referredUserRef),
      tx.get(referralRef),
      tx.get(settingsRef),
    ]);

    if (!referredUserSnap.exists) {
      throw new HttpsError('failed-precondition', 'User profile not initialized yet.');
    }
    if (existingReferralSnap.exists) {
      throw new HttpsError('already-exists', 'আপনার অ্যাকাউন্টে ইতিমধ্যেই একটি রেফারেল যুক্ত আছে।');
    }

    const referredUserData = referredUserSnap.data()!;
    if (
      referredUserData.email &&
      referrerData.email &&
      String(referredUserData.email).toLowerCase() === String(referrerData.email).toLowerCase()
    ) {
      throw new HttpsError('failed-precondition', 'Self-referral is not permitted.');
    }
    if (
      referredUserData.phone &&
      referrerData.phone &&
      String(referredUserData.phone).trim() === String(referrerData.phone).trim()
    ) {
      throw new HttpsError('failed-precondition', 'Self-referral with identical phone number is not permitted.');
    }

    const settings = settingsSnap.data() || {};
    if (settings.referralRewardsEnabled === false) {
      throw new HttpsError('failed-precondition', 'রেফারেল প্রোগ্রাম বর্তমানে বন্ধ রয়েছে।');
    }

    const minAdsRequired = Math.max(0, Number(settings.referralMinAdsRequired ?? 3));

    tx.set(referralRef, {
      referrerId,
      referrerName: String(referrerData.name || 'Referrer'),
      referrerCode: normalizedCode,
      referredUserId: auth.uid,
      referredName: String(referredUserData.name || 'সদস্য'),
      phoneMasked: maskPhone(String(referredUserData.phone || '')),
      status: 'pending',
      rewardCredited: false,
      requiredAds: minAdsRequired,
      commissionEarned: 0,
      adsCompleted: 0,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.update(referredUserRef, {
      referredBy: normalizedCode,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      referrerWalletRef,
      {
        userId: referrerId,
        totalReferrals: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  });

  // Immediately check if eligibility conditions are already satisfied (e.g., minAdsRequired === 0)
  const evalResult = await evaluateAndCreditReferralReward(auth.uid);

  return {
    ok: true,
    message: evalResult.qualifiedNow
      ? 'রেফারেল সফলভাবে যুক্ত হয়েছে এবং যোগ্যতা যাচাই হয়ে বোনাস ক্রেডিট হয়েছে।'
      : 'রেফারেল কোড সফলভাবে যুক্ত হয়েছে। যোগ্যতার শর্ত পূরণ হলে রেফারেল বোনাস স্বয়ংক্রিয়ভাবে ক্রেডিট হবে।',
    data: evalResult,
  };
});

/**
 * 9. Evaluate Referral Reward — Re-checks server-side eligibility for current user
 */
export const evaluateReferralReward = onCall(async (request) => {
  const auth = requireAuth(request);
  const result = await evaluateAndCreditReferralReward(auth.uid);
  return {
    ok: true,
    message: result.qualifiedNow
      ? 'রেফারেল যোগ্যতা সম্পন্ন হয়ে বোনাস ক্রেডিট হয়েছে।'
      : 'রেফারেল স্ট্যাটাস যাচাই করা হয়েছে।',
    data: result,
  };
});

/**
 * 10. Admin Set User Status (Block / Unblock) — Admin verified
 */
export const adminSetUserStatus = onCall(async (request) => {
  const adminAuth = await requireAdminAsync(request);
  const targetUid = String(request.data?.uid || '').trim();
  const nextStatus = String(request.data?.status || '');

  if (!targetUid || !['active', 'suspended'].includes(nextStatus)) {
    throw new HttpsError('invalid-argument', 'Valid uid and status (active/suspended) required.');
  }
  if (targetUid === adminAuth.uid && nextStatus === 'suspended') {
    throw new HttpsError('failed-precondition', 'Administrators cannot block their own account.');
  }

  const userRef = db.collection('users').doc(targetUid);
  const snap = await userRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'User profile not found.');
  }

  await userRef.update({
    accountStatus: nextStatus,
    updatedAt: FieldValue.serverTimestamp(),
  });

  try {
    await admin.auth().updateUser(targetUid, { disabled: nextStatus === 'suspended' });
  } catch {
    // Ignore if user only exists in Firestore
  }

  await writeAdminLog({
    adminUid: adminAuth.uid,
    adminEmail: String(adminAuth.token.email || ''),
    action: nextStatus === 'suspended' ? 'user_blocked' : 'user_unblocked',
    targetType: 'user',
    targetId: targetUid,
    details: `${nextStatus === 'suspended' ? 'Blocked' : 'Unblocked'} user ${String(snap.data()?.name || targetUid)} (${targetUid})`,
  });

  return { ok: true, message: `User status updated to ${nextStatus}.` };
});

/**
 * 11. Set Admin Custom Claim — Verified Admin only
 */
export const setAdminRole = onCall(async (request) => {
  const adminAuth = await requireAdminAsync(request);
  const targetUid = String(request.data?.uid || '').trim();
  const grantAdmin = Boolean(request.data?.isAdmin);
  if (!targetUid) throw new HttpsError('invalid-argument', 'Target uid is required.');

  const targetUser = await admin.auth().getUser(targetUid);
  await admin.auth().setCustomUserClaims(targetUid, { admin: grantAdmin });

  if (grantAdmin) {
    await db.collection('admins').doc(targetUid).set({
      email: targetUser.email || '',
      role: 'admin',
      createdAt: FieldValue.serverTimestamp(),
    });
  } else {
    await db.collection('admins').doc(targetUid).delete();
  }

  await writeAdminLog({
    adminUid: adminAuth.uid,
    adminEmail: String(adminAuth.token.email || ''),
    action: grantAdmin ? 'admin_role_granted' : 'admin_role_revoked',
    targetType: 'admin',
    targetId: targetUid,
    details: `Custom claim admin=${grantAdmin} updated for ${targetUser.email || targetUid}`,
  });

  return { ok: true, message: `Custom claim admin=${grantAdmin} updated for ${targetUid}.` };
});
