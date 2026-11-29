import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  ADMIN_TRANSACTIONS_DATA,
  ADMIN_USERS_DATA,
  ADMIN_WITHDRAWALS_DATA,
  INITIAL_PLATFORM_SETTINGS,
  SAMPLE_ADS,
  SAMPLE_REFERRALS,
  SAMPLE_SURVEYS,
} from '../data/sampleData';
import type {
  AdCampaign,
  AdminLogRecord,
  PlatformSettings,
  ReferralMember,
  SurveyItem,
  TransactionRecord,
  UserProfile,
  WithdrawalRequest,
} from '../types';
import { OperationType, db, handleFirestoreError, isFirebaseConfigured, storage } from './firebase';
import { FIREBASE_COLLECTIONS } from './firebaseConfig';
import { functionsService } from './functionsService';

export interface AdminActor {
  uid: string;
  email: string;
}

export interface AdCampaignInput {
  title: string;
  titleEn?: string;
  advertiser: string;
  category: AdCampaign['category'];
  durationSec: number;
  reward: number;
  maxViews: number;
  dailyLimit: number;
  imageUrl?: string;
  adProvider?: AdCampaign['adProvider'];
  adUnitId?: string;
  accentColor: string;
  description: string;
  status: AdCampaign['status'];
}

export interface SurveyInput {
  title: string;
  partner: string;
  category: SurveyItem['category'];
  durationMin: number;
  questionsCount: number;
  reward: number;
  status: SurveyItem['status'];
  description: string;
  surveyUrl?: string;
  provider?: SurveyItem['provider'];
  sampleQuestions: SurveyItem['sampleQuestions'];
}

function sanitizeHttpsUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (!/^https:\/\/[^\s]+$/i.test(trimmed)) {
    throw new Error('Only secure https:// URLs are allowed.');
  }
  return trimmed.slice(0, 500);
}

function assertDb() {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function isFunctionsUnavailableError(err: unknown): boolean {
  const code = String((err as { code?: string })?.code ?? '').toLowerCase();
  const msg = String((err as { message?: string })?.message ?? '').toLowerCase();
  return (
    code.includes('not-found') ||
    code.includes('unavailable') ||
    code.includes('internal') ||
    code.includes('unimplemented') ||
    msg.includes('cors') ||
    msg.includes('failed to fetch') ||
    msg.includes('network')
  );
}

export const adminService = {
  dataSourceMode: isFirebaseConfigured ? 'firebase' : 'preview',
  collections: FIREBASE_COLLECTIONS,

  // Preview getters preserved for unauthenticated User Panel preview compatibility
  getUsers(): UserProfile[] {
    return [...ADMIN_USERS_DATA];
  },

  getAds(): AdCampaign[] {
    return [...SAMPLE_ADS];
  },

  getSurveys(): SurveyItem[] {
    return [...SAMPLE_SURVEYS];
  },

  getWithdrawals(): WithdrawalRequest[] {
    return [...ADMIN_WITHDRAWALS_DATA];
  },

  getTransactions(): TransactionRecord[] {
    return [...ADMIN_TRANSACTIONS_DATA];
  },

  getReferrals(): ReferralMember[] {
    return [...SAMPLE_REFERRALS];
  },

  getSettings(): PlatformSettings {
    return {
      ...INITIAL_PLATFORM_SETTINGS,
      dailyBonusStreakRewards: [...INITIAL_PLATFORM_SETTINGS.dailyBonusStreakRewards],
      methodsEnabled: { ...INITIAL_PLATFORM_SETTINGS.methodsEnabled },
    };
  },

  // --- Real Firebase Admin Audit Log Writer ---
  async logAdminAction(
    actor: AdminActor,
    entry: {
      action: string;
      targetType: AdminLogRecord['targetType'];
      targetId: string;
      details: string;
    }
  ): Promise<void> {
    if (!db) return;
    try {
      await addDoc(collection(db, FIREBASE_COLLECTIONS.adminLogs), {
        adminUid: actor.uid,
        adminEmail: (actor.email || 'admin@adviewearn.app').slice(0, 150),
        action: entry.action.trim().slice(0, 80),
        targetType: entry.targetType,
        targetId: entry.targetId.trim().slice(0, 128) || 'system',
        details: entry.details.trim().slice(0, 500),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      // Never swallow silently; surface through structured Firestore error logger
      console.error('Failed to record admin_logs entry:', error);
    }
  },

  // --- Firebase Storage Ad Image Upload ---
  async uploadAdImage(adKey: string, file: File): Promise<string> {
    if (!storage) {
      throw new Error('Firebase Storage কনফিগার করা নেই।');
    }
    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    if (!allowedTypes.has(file.type.toLowerCase())) {
      throw new Error('শুধুমাত্র PNG, JPG, WebP অথবা GIF ছবি আপলোড করুন।');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('বিজ্ঞাপনের ছবির সাইজ ৫ মেগাবাইটের কম হতে হবে।');
    }
    const safeId = adKey.replace(/[^a-zA-Z0-9_-]/g, '') || 'campaign';
    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const imageRef = ref(storage, `advertisements/${safeId}/banner_${Date.now()}.${safeExt}`);
    await uploadBytes(imageRef, file, { contentType: file.type });
    return getDownloadURL(imageRef);
  },

  // --- User Management (Block / Unblock) ---
  async setUserStatus(
    actor: AdminActor,
    uid: string,
    status: 'active' | 'suspended',
    userName: string
  ): Promise<{ viaCloudFunction: boolean }> {
    const firestore = assertDb();
    try {
      await functionsService.adminSetUserStatus({ uid, status });
      return { viaCloudFunction: true };
    } catch (err) {
      if (!isFunctionsUnavailableError(err)) {
        throw err;
      }
      // Fallback to Firestore admin-guarded update when Cloud Functions are not yet deployed
      try {
        await updateDoc(doc(firestore, FIREBASE_COLLECTIONS.users, uid), {
          accountStatus: status,
          updatedAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.users}/${uid}`);
      }
      await this.logAdminAction(actor, {
        action: status === 'suspended' ? 'user_blocked' : 'user_unblocked',
        targetType: 'user',
        targetId: uid,
        details: `${status === 'suspended' ? 'Blocked' : 'Unblocked'} user ${userName} (${uid})`,
      });
      return { viaCloudFunction: false };
    }
  },

  // --- Advertisement Management ---
  async createAdvertisement(actor: AdminActor, input: AdCampaignInput): Promise<string> {
    const firestore = assertDb();
    const safeImageUrl = sanitizeHttpsUrl(input.imageUrl);
    const payload: Record<string, unknown> = {
      title: input.title.trim().slice(0, 160),
      titleEn: (input.titleEn?.trim() || input.title.trim()).slice(0, 160),
      advertiser: input.advertiser.trim().slice(0, 120),
      category: input.category,
      durationSec: Math.max(5, Math.min(600, Number(input.durationSec) || 30)),
      reward: Math.max(0, Math.min(1000, Number(input.reward) || 0)),
      viewsCount: 0,
      maxViews: Math.max(1, Math.min(10000000, Number(input.maxViews) || 1000)),
      dailyLimit: Math.max(1, Math.min(1000, Number(input.dailyLimit) || 10)),
      dailyRemaining: Math.max(1, Math.min(1000, Number(input.dailyLimit) || 10)),
      adProvider: input.adProvider || 'google_admob',
      adUnitId: (input.adUnitId || '').trim().slice(0, 160),
      status: input.status,
      accentColor: (input.accentColor || '#E60073').slice(0, 20),
      description: input.description.trim().slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safeImageUrl) {
      payload.imageUrl = safeImageUrl;
    }

    let docId = '';
    try {
      const created = await addDoc(collection(firestore, FIREBASE_COLLECTIONS.advertisements), payload);
      docId = created.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, FIREBASE_COLLECTIONS.advertisements);
    }

    await this.logAdminAction(actor, {
      action: 'advertisement_created',
      targetType: 'advertisement',
      targetId: docId,
      details: `Created ad "${input.title.trim()}" (Reward ৳${input.reward}, ${input.durationSec}s, Daily Limit ${input.dailyLimit}, Provider: ${payload.adProvider})`,
    });
    return docId;
  },

  async updateAdvertisement(actor: AdminActor, id: string, input: AdCampaignInput): Promise<void> {
    const firestore = assertDb();
    const payload: Record<string, unknown> = {
      title: input.title.trim().slice(0, 160),
      titleEn: (input.titleEn?.trim() || input.title.trim()).slice(0, 160),
      advertiser: input.advertiser.trim().slice(0, 120),
      category: input.category,
      durationSec: Math.max(5, Math.min(600, Number(input.durationSec) || 30)),
      reward: Math.max(0, Math.min(1000, Number(input.reward) || 0)),
      maxViews: Math.max(1, Math.min(10000000, Number(input.maxViews) || 1000)),
      dailyLimit: Math.max(1, Math.min(1000, Number(input.dailyLimit) || 10)),
      dailyRemaining: Math.max(1, Math.min(1000, Number(input.dailyLimit) || 10)),
      adProvider: input.adProvider || 'google_admob',
      adUnitId: (input.adUnitId || '').trim().slice(0, 160),
      status: input.status,
      accentColor: (input.accentColor || '#E60073').slice(0, 20),
      description: input.description.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (input.imageUrl !== undefined) {
      payload.imageUrl = sanitizeHttpsUrl(input.imageUrl);
    }

    try {
      await updateDoc(doc(firestore, FIREBASE_COLLECTIONS.advertisements, id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.advertisements}/${id}`);
    }

    await this.logAdminAction(actor, {
      action: 'advertisement_updated',
      targetType: 'advertisement',
      targetId: id,
      details: `Updated ad "${input.title.trim()}" (Reward ৳${input.reward}, Status: ${input.status})`,
    });
  },

  async toggleAdvertisementStatus(
    actor: AdminActor,
    id: string,
    currentStatus: AdCampaign['status'],
    title: string
  ): Promise<AdCampaign['status']> {
    const firestore = assertDb();
    const nextStatus: AdCampaign['status'] = currentStatus === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(firestore, FIREBASE_COLLECTIONS.advertisements, id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.advertisements}/${id}`);
    }
    await this.logAdminAction(actor, {
      action: nextStatus === 'active' ? 'advertisement_activated' : 'advertisement_deactivated',
      targetType: 'advertisement',
      targetId: id,
      details: `Set advertisement "${title}" to ${nextStatus}`,
    });
    return nextStatus;
  },

  async deleteAdvertisement(actor: AdminActor, id: string, title: string): Promise<void> {
    const firestore = assertDb();
    try {
      await deleteDoc(doc(firestore, FIREBASE_COLLECTIONS.advertisements, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${FIREBASE_COLLECTIONS.advertisements}/${id}`);
    }
    await this.logAdminAction(actor, {
      action: 'advertisement_deleted',
      targetType: 'advertisement',
      targetId: id,
      details: `Deleted advertisement "${title}" (${id})`,
    });
  },

  // --- Survey Management ---
  async createSurvey(actor: AdminActor, input: SurveyInput): Promise<string> {
    const firestore = assertDb();
    const safeSurveyUrl = sanitizeHttpsUrl(input.surveyUrl);
    let docId = '';
    try {
      const created = await addDoc(collection(firestore, FIREBASE_COLLECTIONS.surveys), {
        title: input.title.trim().slice(0, 160),
        partner: input.partner.trim().slice(0, 120),
        category: input.category,
        durationMin: Math.max(1, Math.min(60, Number(input.durationMin) || 4)),
        questionsCount: Math.max(1, Math.min(100, Number(input.questionsCount) || 5)),
        reward: Math.max(0, Math.min(5000, Number(input.reward) || 0)),
        completions: 0,
        status: input.status,
        description: input.description.trim().slice(0, 500),
        surveyUrl: safeSurveyUrl,
        provider: input.provider || (safeSurveyUrl ? 'custom_postback' : 'direct_verified'),
        sampleQuestions: input.sampleQuestions.slice(0, 20),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      docId = created.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, FIREBASE_COLLECTIONS.surveys);
    }

    await this.logAdminAction(actor, {
      action: 'survey_created',
      targetType: 'survey',
      targetId: docId,
      details: `Created survey "${input.title.trim()}" (Reward ৳${input.reward}${safeSurveyUrl ? ', External Link' : ''})`,
    });
    return docId;
  },

  async updateSurvey(actor: AdminActor, id: string, input: SurveyInput): Promise<void> {
    const firestore = assertDb();
    const safeSurveyUrl = sanitizeHttpsUrl(input.surveyUrl);
    try {
      await updateDoc(doc(firestore, FIREBASE_COLLECTIONS.surveys, id), {
        title: input.title.trim().slice(0, 160),
        partner: input.partner.trim().slice(0, 120),
        category: input.category,
        durationMin: Math.max(1, Math.min(60, Number(input.durationMin) || 4)),
        questionsCount: Math.max(1, Math.min(100, Number(input.questionsCount) || 5)),
        reward: Math.max(0, Math.min(5000, Number(input.reward) || 0)),
        status: input.status,
        description: input.description.trim().slice(0, 500),
        surveyUrl: safeSurveyUrl,
        provider: input.provider || (safeSurveyUrl ? 'custom_postback' : 'direct_verified'),
        sampleQuestions: input.sampleQuestions.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.surveys}/${id}`);
    }

    await this.logAdminAction(actor, {
      action: 'survey_updated',
      targetType: 'survey',
      targetId: id,
      details: `Updated survey "${input.title.trim()}" (Reward ৳${input.reward}, Status: ${input.status})`,
    });
  },

  async toggleSurveyStatus(
    actor: AdminActor,
    id: string,
    currentStatus: SurveyItem['status'],
    title: string
  ): Promise<SurveyItem['status']> {
    const firestore = assertDb();
    const nextStatus: SurveyItem['status'] = currentStatus === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(firestore, FIREBASE_COLLECTIONS.surveys, id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.surveys}/${id}`);
    }
    await this.logAdminAction(actor, {
      action: nextStatus === 'active' ? 'survey_activated' : 'survey_deactivated',
      targetType: 'survey',
      targetId: id,
      details: `Set survey "${title}" to ${nextStatus}`,
    });
    return nextStatus;
  },

  async deleteSurvey(actor: AdminActor, id: string, title: string): Promise<void> {
    const firestore = assertDb();
    try {
      await deleteDoc(doc(firestore, FIREBASE_COLLECTIONS.surveys, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${FIREBASE_COLLECTIONS.surveys}/${id}`);
    }
    await this.logAdminAction(actor, {
      action: 'survey_deleted',
      targetType: 'survey',
      targetId: id,
      details: `Deleted survey "${title}" (${id})`,
    });
  },

  // --- Withdrawal Management (Strictly Atomic via Cloud Functions — No Client Wallet Fallback) ---
  async reviewWithdrawal(
    _actor: AdminActor,
    payload: {
      requestId: string;
      status: 'approved' | 'paid' | 'rejected';
      note?: string;
      transactionReference?: string;
      userName?: string;
      amount?: number;
    }
  ): Promise<{ viaCloudFunction: boolean }> {
    const cleanNote = (payload.note ?? '').trim().slice(0, 300);
    const cleanRef = (payload.transactionReference ?? '').trim().slice(0, 100);

    try {
      await functionsService.reviewWithdrawalRequest({
        requestId: payload.requestId,
        status: payload.status,
        note: cleanNote,
        transactionReference: cleanRef || undefined,
      });
      return { viaCloudFunction: true };
    } catch (err) {
      if (isFunctionsUnavailableError(err)) {
        throw new Error(
          'Firebase Cloud Functions (reviewWithdrawalRequest) must be deployed to securely approve, settle, or refund withdrawal balances.'
        );
      }
      throw err;
    }
  },

  // --- Deposit Verification Management (Strictly Atomic via Cloud Functions) ---
  async reviewDeposit(payload: {
    depositId: string;
    status: 'approved' | 'rejected';
    adminNote?: string;
  }): Promise<void> {
    const cleanNote = (payload.adminNote ?? '').trim().slice(0, 300);
    try {
      await functionsService.reviewDepositRequest({
        depositId: payload.depositId,
        status: payload.status,
        adminNote: cleanNote,
      });
    } catch (err) {
      if (isFunctionsUnavailableError(err)) {
        throw new Error(
          'Firebase Cloud Functions (reviewDepositRequest) must be deployed to verify deposits and credit user wallets safely.'
        );
      }
      throw err;
    }
  },

  // --- Website & Referral Settings ---
  async savePlatformSettings(
    actor: AdminActor,
    next: PlatformSettings,
    summaryNote?: string
  ): Promise<void> {
    const firestore = assertDb();
    const minWdr = Math.max(1, Number(next.minWithdrawAmount) || 200);
    const maxWdr = Math.max(minWdr, Number(next.maxWithdrawAmount) || 25000);

    const streakRewards =
      Array.isArray(next.dailyBonusStreakRewards) && next.dailyBonusStreakRewards.length === 7
        ? next.dailyBonusStreakRewards.map((v) => Math.max(0, Math.min(10000, Number(v) || 0)))
        : [...INITIAL_PLATFORM_SETTINGS.dailyBonusStreakRewards];

    const payload = {
      appName: next.appName.trim().slice(0, 80) || 'Ad View Earn',
      supportEmail: next.supportEmail.trim().slice(0, 150) || 'support@adviewearn.app',
      supportPhone: next.supportPhone.trim().slice(0, 40) || '+880 9612-004455',
      adViewRewardDefault: Math.max(0, Number(next.adViewRewardDefault) || 0),
      referralCommissionPercent: Math.max(0, Math.min(100, Number(next.referralCommissionPercent) || 0)),
      referralSignupBonus: Math.max(0, Number(next.referralSignupBonus) || 0),
      referralRewardsEnabled: Boolean(next.referralRewardsEnabled),
      referralMinAdsRequired: Math.max(
        0,
        Math.min(1000, Math.floor(Number(next.referralMinAdsRequired ?? 3) || 0))
      ),
      referralRequireVerifiedEmail: Boolean(next.referralRequireVerifiedEmail),
      dailyBonusEnabled: Boolean(next.dailyBonusEnabled),
      dailyBonusBaseReward: Math.max(0, Math.min(10000, Number(next.dailyBonusBaseReward) || 0)),
      dailyBonusStreakRewards: streakRewards,
      minWithdrawAmount: minWdr,
      maxWithdrawAmount: maxWdr,
      withdrawFeePercent: Math.max(0, Math.min(50, Number(next.withdrawFeePercent) || 0)),
      dailyAdLimitPerUser: Math.max(1, Number(next.dailyAdLimitPerUser) || 30),
      maintenanceMode: Boolean(next.maintenanceMode),
      registrationEnabled: Boolean(next.registrationEnabled),
      methodsEnabled: {
        bKash: Boolean(next.methodsEnabled.bKash),
        Nagad: Boolean(next.methodsEnabled.Nagad),
        Rocket: Boolean(next.methodsEnabled.Rocket),
      },
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(firestore, FIREBASE_COLLECTIONS.settings, 'platform'), payload, {
        merge: true,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `${FIREBASE_COLLECTIONS.settings}/platform`
      );
    }

    await this.logAdminAction(actor, {
      action: 'settings_updated',
      targetType: 'settings',
      targetId: 'platform',
      details:
        summaryNote ||
        `Updated settings (App: ${payload.appName}, Withdraw: ৳${minWdr}-৳${maxWdr}, Daily Ads: ${payload.dailyAdLimitPerUser}, Referral Min Ads: ${payload.referralMinAdsRequired}, Maintenance: ${payload.maintenanceMode ? 'ON' : 'OFF'})`,
    });
  },

  // --- Admin Notifications Dispatch (Single User or Broadcast Batch) ---
  async sendNotifications(
    actor: AdminActor,
    params: {
      recipientUserIds: string[];
      title: string;
      message: string;
      category: 'earning' | 'withdraw' | 'system' | 'bonus';
    }
  ): Promise<number> {
    const firestore = assertDb();
    const cleanTitle = params.title.trim().slice(0, 160);
    const cleanMessage = params.message.trim().slice(0, 500);
    const uniqueUids = Array.from(
      new Set(params.recipientUserIds.map((id) => id.trim()).filter(Boolean))
    );

    if (!cleanTitle || !cleanMessage) {
      throw new Error('নোটিফিকেশনের শিরোনাম এবং বার্তা লিখুন।');
    }
    if (uniqueUids.length === 0) {
      throw new Error('কমপক্ষে একজন প্রাপক নির্বাচন করুন।');
    }

    const chunkSize = 400;
    try {
      for (let i = 0; i < uniqueUids.length; i += chunkSize) {
        const chunk = uniqueUids.slice(i, i + chunkSize);
        const batch = writeBatch(firestore);
        chunk.forEach((uid) => {
          const notifRef = doc(collection(firestore, FIREBASE_COLLECTIONS.notifications));
          batch.set(notifRef, {
            userId: uid,
            title: cleanTitle,
            message: cleanMessage,
            category: params.category,
            read: false,
            createdAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, FIREBASE_COLLECTIONS.notifications);
    }

    await this.logAdminAction(actor, {
      action: uniqueUids.length > 1 ? 'notification_broadcast' : 'notification_sent',
      targetType: 'notification',
      targetId: uniqueUids.length === 1 ? uniqueUids[0] : `batch_${uniqueUids.length}`,
      details: `Sent "${cleanTitle}" (${params.category}) to ${uniqueUids.length} user(s)`,
    });

    return uniqueUids.length;
  },
};
