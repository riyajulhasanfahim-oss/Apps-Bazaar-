import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { adminService } from '../services/adminService';
import { authService } from '../services/authService';
import { OperationType, db, handleFirestoreError } from '../services/firebase';
import { FIREBASE_COLLECTIONS } from '../services/firebaseConfig';
import { functionsService } from '../services/functionsService';
import { userService } from '../services/userService';
import type {
  ActivityRecord,
  AdCampaign,
  AdCompletionRecord,
  AdSessionRecord,
  DailyBonusClaimRecord,
  DailyBonusDay,
  DepositRequest,
  NotificationItem,
  PlatformSettings,
  ReferralMember,
  SupportTicket,
  SurveyCompletionRecord,
  SurveyItem,
  TransactionRecord,
  UserProfile,
  WalletData,
  WithdrawalRequest,
} from '../types';
import { useAuth } from './useAuth';

interface AppStateContextValue {
  isLiveFirestore: boolean;
  wallet: WalletData;
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  activities: ActivityRecord[];
  adSessions: AdSessionRecord[];
  adCompletions: AdCompletionRecord[];
  surveyCompletions: SurveyCompletionRecord[];
  dailyBonusClaims: DailyBonusClaimRecord[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  bonusDays: DailyBonusDay[];
  claimedBonusToday: boolean;
  todayDhakaKey: string;
  tickets: SupportTicket[];
  addSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>) => Promise<void>;
  referrals: ReferralMember[];
  // Admin datasets & operations
  adminUsers: UserProfile[];
  updateAdminUserStatus: (id: string, status: UserProfile['status']) => Promise<void>;
  ads: AdCampaign[];
  addAdCampaign: (ad: Omit<AdCampaign, 'id' | 'viewsCount' | 'createdAt'>) => Promise<void>;
  toggleAdStatus: (id: string) => Promise<void>;
  deleteAdCampaign: (id: string) => Promise<void>;
  surveys: SurveyItem[];
  addSurvey: (survey: Omit<SurveyItem, 'id' | 'completions'>) => Promise<void>;
  toggleSurveyStatus: (id: string) => Promise<void>;
  withdrawals: WithdrawalRequest[];
  depositRequests: DepositRequest[];
  updateWithdrawalStatus: (
    id: string,
    status: 'approved' | 'rejected',
    note?: string
  ) => Promise<void>;
  transactions: TransactionRecord[];
  platformSettings: PlatformSettings;
  updatePlatformSettings: (next: PlatformSettings) => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function getDhakaDayKey(date: Date = new Date()): string {
  const dhakaMs = date.getTime() + 6 * 60 * 60 * 1000;
  const d = new Date(dhakaMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  const maybeTs = ts as Timestamp;
  if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
  if (typeof maybeTs.toDate === 'function') return maybeTs.toDate().getTime();
  return 0;
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'এইমাত্র';
  if (typeof ts === 'string') return ts;
  const maybeTs = ts as Timestamp;
  if (typeof maybeTs.toDate === 'function') {
    const d = maybeTs.toDate();
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'এইমাত্র';
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'ইউ';
  return clean.slice(0, 2);
}

const DEFAULT_WALLET: WalletData = {
  userId: 'preview',
  availableBalance: 6749.68,
  totalEarnings: 6749.68,
  totalWithdrawals: 500,
  pendingWithdrawalAmount: 1000,
  totalDeposits: 300,
  todayEarnings: 128.5,
  dailyAdsWatched: 14,
  currentStreak: 4,
  totalReferrals: 182,
};

const ZERO_LIVE_WALLET: WalletData = {
  userId: '',
  availableBalance: 0,
  totalEarnings: 0,
  totalWithdrawals: 0,
  pendingWithdrawalAmount: 0,
  totalDeposits: 0,
  todayEarnings: 0,
  adEarnings: 0,
  surveyEarnings: 0,
  bonusEarnings: 0,
  referralEarnings: 0,
  dailyAdsWatched: 0,
  currentStreak: 0,
  totalReferrals: 0,
};

const DAY_LABELS = ['দিন ১', 'দিন ২', 'দিন ৩', 'দিন ৪', 'দিন ৫', 'দিন ৬', 'দিন ৭'];

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const isLiveFirestore = Boolean(user && db);

  const [profile, setProfile] = useState<UserProfile>(() => userService.getProfile());
  const [wallet, setWallet] = useState<WalletData>(DEFAULT_WALLET);
  const [activities, setActivities] = useState<ActivityRecord[]>(() => userService.getActivities());
  const [adSessions, setAdSessions] = useState<AdSessionRecord[]>([]);
  const [adCompletions, setAdCompletions] = useState<AdCompletionRecord[]>([]);
  const [surveyCompletions, setSurveyCompletions] = useState<SurveyCompletionRecord[]>([]);
  const [dailyBonusClaims, setDailyBonusClaims] = useState<DailyBonusClaimRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    userService.getNotifications()
  );
  const [tickets, setTickets] = useState<SupportTicket[]>(() => userService.getSupportTickets());
  const [referrals, setReferrals] = useState<ReferralMember[]>(() => userService.getReferrals());

  const [adminUsers, setAdminUsers] = useState<UserProfile[]>(() => adminService.getUsers());
  const [ads, setAds] = useState<AdCampaign[]>(() => adminService.getAds());
  const [surveys, setSurveys] = useState<SurveyItem[]>(() => adminService.getSurveys());
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(() =>
    adminService.getWithdrawals()
  );
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() =>
    adminService.getTransactions()
  );
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() =>
    adminService.getSettings()
  );

  // Sync non-PII platform settings even before login (for registrationEnabled & maintenanceMode)
  useEffect(() => {
    if (!db) return;
    const unsub = onSnapshot(
      doc(db, FIREBASE_COLLECTIONS.settings, 'platform'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const nextLimit = Number(data.dailyAdLimitPerUser ?? 30);
        setPlatformSettings((prev) => ({
          ...prev,
          appName: String(data.appName ?? prev.appName),
          supportEmail: String(data.supportEmail ?? prev.supportEmail),
          supportPhone: String(data.supportPhone ?? prev.supportPhone),
          adViewRewardDefault: Number(data.adViewRewardDefault ?? prev.adViewRewardDefault),
          referralCommissionPercent: Number(
            data.referralCommissionPercent ?? prev.referralCommissionPercent
          ),
          referralSignupBonus: Number(data.referralSignupBonus ?? prev.referralSignupBonus),
          referralRewardsEnabled:
            data.referralRewardsEnabled !== undefined
              ? Boolean(data.referralRewardsEnabled)
              : prev.referralRewardsEnabled,
          referralMinAdsRequired: Number(
            data.referralMinAdsRequired ?? prev.referralMinAdsRequired
          ),
          referralRequireVerifiedEmail: Boolean(
            data.referralRequireVerifiedEmail ?? prev.referralRequireVerifiedEmail
          ),
          dailyBonusEnabled:
            data.dailyBonusEnabled !== undefined
              ? Boolean(data.dailyBonusEnabled)
              : prev.dailyBonusEnabled,
          dailyBonusBaseReward: Number(data.dailyBonusBaseReward ?? prev.dailyBonusBaseReward),
          dailyBonusStreakRewards:
            Array.isArray(data.dailyBonusStreakRewards) && data.dailyBonusStreakRewards.length === 7
              ? data.dailyBonusStreakRewards.map((v: unknown) => Number(v) || 0)
              : prev.dailyBonusStreakRewards,
          minWithdrawAmount: Number(data.minWithdrawAmount ?? prev.minWithdrawAmount),
          maxWithdrawAmount: Number(data.maxWithdrawAmount ?? prev.maxWithdrawAmount),
          withdrawFeePercent: Number(data.withdrawFeePercent ?? prev.withdrawFeePercent),
          dailyAdLimitPerUser: nextLimit,
          maintenanceMode: Boolean(data.maintenanceMode ?? prev.maintenanceMode),
          registrationEnabled:
            data.registrationEnabled !== undefined
              ? Boolean(data.registrationEnabled)
              : prev.registrationEnabled,
          methodsEnabled: {
            bKash: Boolean(data.methodsEnabled?.bKash ?? prev.methodsEnabled.bKash),
            Nagad: Boolean(data.methodsEnabled?.Nagad ?? prev.methodsEnabled.Nagad),
            Rocket: Boolean(data.methodsEnabled?.Rocket ?? prev.methodsEnabled.Rocket),
          },
        }));
        setProfile((prev) => ({ ...prev, dailyAdsLimit: nextLimit }));
      },
      () => {
        // Non-fatal if settings/platform is not created yet
      }
    );
    return () => unsub();
  }, []);

  // Sync real-time Firestore listeners when authenticated (strictly user-scoped to minimize reads)
  useEffect(() => {
    if (!user || !db) {
      setProfile(userService.getProfile());
      setWallet(DEFAULT_WALLET);
      setActivities(userService.getActivities());
      setAdSessions([]);
      setAdCompletions([]);
      setSurveyCompletions([]);
      setDailyBonusClaims([]);
      setNotifications(userService.getNotifications());
      setTickets(userService.getSupportTickets());
      setReferrals(userService.getReferrals());
      setAds(adminService.getAds());
      setSurveys(adminService.getSurveys());
      setWithdrawals(adminService.getWithdrawals());
      setDepositRequests([]);
      setTransactions(adminService.getTransactions());
      setAdminUsers(adminService.getUsers());
      return;
    }

    // Clear preview data immediately when switching to live Firebase user
    setWallet({ ...ZERO_LIVE_WALLET, userId: user.uid });
    setActivities([]);
    setAdSessions([]);
    setAdCompletions([]);
    setSurveyCompletions([]);
    setDailyBonusClaims([]);
    setNotifications([]);
    setTickets([]);
    setReferrals([]);
    setWithdrawals([]);
    setDepositRequests([]);

    const uid = user.uid;
    const unsubs: Array<() => void> = [];

    // 1. Live User Profile listener
    unsubs.push(
      onSnapshot(
        doc(db, FIREBASE_COLLECTIONS.users, uid),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          const name = String(data.name || user.displayName || 'ব্যবহারকারী');
          setProfile((prev) => ({
            ...prev,
            id: uid,
            uid,
            name,
            email: String(data.email || user.email || ''),
            phone: String(data.phone || ''),
            district: String(data.district || 'ঢাকা'),
            avatarInitials: getInitials(name),
            avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
            referralCode: String(data.referralCode || prev.referralCode),
            referredBy: data.referredBy ? String(data.referredBy) : undefined,
            joinedDate: formatTimestamp(data.createdAt),
            verified: user.emailVerified,
            status: (data.accountStatus as UserProfile['status']) || 'active',
          }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.GET, `${FIREBASE_COLLECTIONS.users}/${uid}`)
      )
    );

    // 2. Live Wallet listener (balances updated strictly via Cloud Functions)
    unsubs.push(
      onSnapshot(
        doc(db, FIREBASE_COLLECTIONS.wallets, uid),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          const nextWallet: WalletData = {
            userId: uid,
            availableBalance: Number(data.availableBalance ?? 0),
            totalEarnings: Number(data.totalEarnings ?? 0),
            totalWithdrawals: Number(data.totalWithdrawals ?? 0),
            pendingWithdrawalAmount: Number(data.pendingWithdrawalAmount ?? 0),
            totalDeposits: Number(data.totalDeposits ?? 0),
            todayEarnings: Number(data.todayEarnings ?? 0),
            adEarnings: Number(data.adEarnings ?? 0),
            surveyEarnings: Number(data.surveyEarnings ?? 0),
            bonusEarnings: Number(data.bonusEarnings ?? 0),
            referralEarnings: Number(data.referralEarnings ?? 0),
            dailyAdsWatched: Number(data.dailyAdsWatched ?? 0),
            lastAdDate: data.lastAdDate ? String(data.lastAdDate) : undefined,
            currentStreak: Number(data.currentStreak ?? 0),
            lastBonusDate: data.lastBonusDate ? String(data.lastBonusDate) : undefined,
            totalReferrals: Number(data.totalReferrals ?? 0),
          };
          setWallet(nextWallet);
          setProfile((prev) => ({
            ...prev,
            availableBalance: nextWallet.availableBalance,
            totalEarnings: nextWallet.totalEarnings,
            totalWithdrawals: nextWallet.totalWithdrawals,
            pendingWithdrawalAmount: nextWallet.pendingWithdrawalAmount,
            totalDeposits: nextWallet.totalDeposits,
            todayEarnings: nextWallet.todayEarnings,
            dailyAdsWatched: nextWallet.dailyAdsWatched,
            currentStreak: nextWallet.currentStreak,
            totalReferrals: nextWallet.totalReferrals,
          }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.GET, `${FIREBASE_COLLECTIONS.wallets}/${uid}`)
      )
    );

    // 3. Live User Transactions listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.transactions),
          where('userId', '==', uid),
          limit(200)
        ),
        (snap) => {
          const rows: ActivityRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              const ms = toTimestampMs(data.createdAt);
              return {
                id: d.id,
                title: String(data.title || 'লেনদেন'),
                description: data.description ? String(data.description) : undefined,
                category: (data.type as ActivityRecord['category']) || 'ad_view',
                method: (data.method as ActivityRecord['method']) || 'System',
                amount: Number(data.amount ?? 0),
                isCredit: Boolean(data.isCredit),
                timestamp: formatTimestamp(data.createdAt),
                dateLabel: formatTimestamp(data.createdAt),
                createdAtMs: ms,
                status: (data.status as ActivityRecord['status']) || 'completed',
                reference: data.reference ? String(data.reference) : d.id.slice(0, 8).toUpperCase(),
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setActivities(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.transactions)
      )
    );

    // 4. Live User Ad Sessions listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.adSessions),
          where('userId', '==', uid),
          limit(100)
        ),
        (snap) => {
          const rows: AdSessionRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || uid),
                adId: String(data.adId || ''),
                adTitle: String(data.adTitle || 'বিজ্ঞাপন'),
                provider: (data.provider as AdSessionRecord['provider']) || 'google_admob',
                adUnitId: data.adUnitId ? String(data.adUnitId) : undefined,
                reward: Number(data.reward ?? 0),
                requiredDurationSec: Number(data.requiredDurationSec ?? 30),
                nonce: String(data.nonce || ''),
                status: (data.status as AdSessionRecord['status']) || 'pending',
                providerTransactionId: data.providerTransactionId
                  ? String(data.providerTransactionId)
                  : undefined,
                startedAt: formatTimestamp(data.startedAt),
                startedAtMs: toTimestampMs(data.startedAt),
                expiresAtMs: toTimestampMs(data.expiresAt),
                verifiedAt: data.verifiedAt ? formatTimestamp(data.verifiedAt) : undefined,
              };
            })
            .sort((a, b) => b.startedAtMs - a.startedAtMs);
          setAdSessions(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.adSessions)
      )
    );

    // 5. Live User Ad Completions listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.adCompletions),
          where('userId', '==', uid),
          limit(200)
        ),
        (snap) => {
          const rows: AdCompletionRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || uid),
                adId: String(data.adId || ''),
                adTitle: data.adTitle ? String(data.adTitle) : undefined,
                sessionId: data.sessionId ? String(data.sessionId) : undefined,
                provider: data.provider ? String(data.provider) : undefined,
                providerTransactionId: data.providerTransactionId
                  ? String(data.providerTransactionId)
                  : undefined,
                verifiedByProvider: Boolean(data.verifiedByProvider),
                rewardCredited: Number(data.rewardCredited ?? 0),
                completedAt: formatTimestamp(data.completedAt),
                completedAtMs: toTimestampMs(data.completedAt),
              };
            })
            .sort((a, b) => b.completedAtMs - a.completedAtMs);
          setAdCompletions(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.adCompletions)
      )
    );

    // 6. Live User Survey Completions listener (pending & completed)
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.surveyCompletions),
          where('userId', '==', uid),
          limit(100)
        ),
        (snap) => {
          const rows: SurveyCompletionRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              const completedMs = toTimestampMs(data.completedAt);
              const startedMs = toTimestampMs(data.startedAt);
              return {
                id: d.id,
                userId: String(data.userId || uid),
                userName: data.userName ? String(data.userName) : undefined,
                surveyId: String(data.surveyId || ''),
                surveyTitle: data.surveyTitle ? String(data.surveyTitle) : undefined,
                status: (data.status as SurveyCompletionRecord['status']) || 'completed',
                provider: data.provider ? String(data.provider) : undefined,
                providerTransactionId: data.providerTransactionId
                  ? String(data.providerTransactionId)
                  : undefined,
                rewardCredited: Number(data.rewardCredited ?? 0),
                startedAt: data.startedAt ? formatTimestamp(data.startedAt) : undefined,
                completedAt: data.completedAt
                  ? formatTimestamp(data.completedAt)
                  : formatTimestamp(data.startedAt),
                completedAtMs: completedMs || startedMs,
              };
            })
            .sort((a, b) => b.completedAtMs - a.completedAtMs);
          setSurveyCompletions(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.surveyCompletions)
      )
    );

    // 7. Live User Daily Bonus Claims listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.dailyBonusClaims),
          where('userId', '==', uid),
          limit(60)
        ),
        (snap) => {
          const rows: DailyBonusClaimRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || uid),
                dayKey: String(data.dayKey || ''),
                streakDay: Number(data.streakDay ?? 1),
                rewardAmount: Number(data.rewardAmount ?? 0),
                claimedAt: formatTimestamp(data.claimedAt),
                claimedAtMs: toTimestampMs(data.claimedAt),
              };
            })
            .sort((a, b) => b.claimedAtMs - a.claimedAtMs);
          setDailyBonusClaims(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.dailyBonusClaims)
      )
    );

    // 8. Live User Notifications listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.notifications),
          where('userId', '==', uid),
          limit(50)
        ),
        (snap) => {
          const rows: NotificationItem[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              message: String(data.message || ''),
              category: (data.category as NotificationItem['category']) || 'system',
              timeAgo: formatTimestamp(data.createdAt),
              read: Boolean(data.read),
            };
          });
          setNotifications(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.notifications)
      )
    );

    // 9. Live User Support Tickets listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.supportTickets),
          where('userId', '==', uid),
          limit(30)
        ),
        (snap) => {
          const rows: SupportTicket[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              subject: String(data.subject || ''),
              category: String(data.category || ''),
              message: String(data.message || ''),
              status: (data.status as SupportTicket['status']) || 'open',
              createdAt: formatTimestamp(data.createdAt),
              reply: data.reply ? String(data.reply) : undefined,
            };
          });
          setTickets(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.supportTickets)
      )
    );

    // 10. Live User Referrals listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.referrals),
          where('referrerId', '==', uid),
          limit(100)
        ),
        (snap) => {
          const rows: ReferralMember[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                referrerId: data.referrerId ? String(data.referrerId) : uid,
                referredUserId: data.referredUserId ? String(data.referredUserId) : d.id,
                name: String(data.referredName || 'সদস্য'),
                phoneMasked: String(data.phoneMasked || '017****0000'),
                joinedDate: formatTimestamp(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                status: (data.status as ReferralMember['status']) || 'pending',
                rewardCredited: Boolean(data.rewardCredited),
                requiredAds: Number(data.requiredAds ?? 3),
                qualifiedAt: data.qualifiedAt ? formatTimestamp(data.qualifiedAt) : undefined,
                commissionEarned: Number(data.commissionEarned ?? 0),
                adsCompleted: Number(data.adsCompleted ?? 0),
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setReferrals(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.referrals)
      )
    );

    // 11. Live Advertisements (Strict Firestore catalog — user-scoped active ads)
    const adsQuery = query(
      collection(db, FIREBASE_COLLECTIONS.advertisements),
      where('status', '==', 'active'),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        adsQuery,
        (snap) => {
          const rows: AdCampaign[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              titleEn: String(data.titleEn || data.title || ''),
              advertiser: String(data.advertiser || ''),
              category: (data.category as AdCampaign['category']) || 'video',
              durationSec: Number(data.durationSec ?? 30),
              reward: Number(data.reward ?? 2),
              viewsCount: Number(data.viewsCount ?? 0),
              maxViews: Number(data.maxViews ?? 10000),
              dailyLimit: Number(data.dailyLimit ?? data.dailyRemaining ?? 10),
              dailyRemaining: Number(data.dailyRemaining ?? data.dailyLimit ?? 10),
              imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
              adProvider: (data.adProvider as AdCampaign['adProvider']) || 'google_admob',
              adUnitId: data.adUnitId ? String(data.adUnitId) : undefined,
              status: (data.status as AdCampaign['status']) || 'active',
              accentColor: String(data.accentColor || '#E60073'),
              description: String(data.description || ''),
              createdAt: formatTimestamp(data.createdAt),
            };
          });
          setAds(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.advertisements)
      )
    );

    // 12. Live Active Surveys (strictly active catalog for User Panel)
    const surveysQuery = query(
      collection(db, FIREBASE_COLLECTIONS.surveys),
      where('status', '==', 'active'),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        surveysQuery,
        (snap) => {
          const rows: SurveyItem[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              partner: String(data.partner || ''),
              category: (data.category as SurveyItem['category']) || 'consumer',
              durationMin: Number(data.durationMin ?? 4),
              questionsCount: Number(data.questionsCount ?? 5),
              reward: Number(data.reward ?? 25),
              completions: Number(data.completions ?? 0),
              status: (data.status as SurveyItem['status']) || 'active',
              description: String(data.description || ''),
              surveyUrl: data.surveyUrl ? String(data.surveyUrl) : undefined,
              provider: (data.provider as SurveyItem['provider']) || 'direct_verified',
              sampleQuestions: Array.isArray(data.sampleQuestions) ? data.sampleQuestions : [],
            };
          });
          setSurveys(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.surveys)
      )
    );

    // 13. Live Withdrawals (strictly own user records; AdminDataProvider handles full admin queue)
    const wdrQuery = query(
      collection(db, FIREBASE_COLLECTIONS.withdrawalRequests),
      where('userId', '==', uid),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        wdrQuery,
        (snap) => {
          const rows: WithdrawalRequest[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || ''),
                userName: String(data.userName || ''),
                userPhone: String(data.userPhone || ''),
                method: (data.method as WithdrawalRequest['method']) || 'bKash',
                accountNumber: String(data.accountNumber || ''),
                amount: Number(data.amount ?? 0),
                fee: Number(data.fee ?? 0),
                netAmount: Number(data.netAmount ?? 0),
                status: (data.status as WithdrawalRequest['status']) || 'pending',
                refunded: Boolean(data.refunded),
                settled: Boolean(data.settled),
                requestedAt: formatTimestamp(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                paidAt: data.paidAt ? formatTimestamp(data.paidAt) : undefined,
                transactionReference: data.transactionReference
                  ? String(data.transactionReference)
                  : undefined,
                note: data.note ? String(data.note) : undefined,
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setWithdrawals(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.withdrawalRequests)
      )
    );

    // 15. Live User Deposit Requests listener
    unsubs.push(
      onSnapshot(
        query(
          collection(db, FIREBASE_COLLECTIONS.depositRequests),
          where('userId', '==', uid),
          limit(50)
        ),
        (snap) => {
          const rows: DepositRequest[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || uid),
                userName: String(data.userName || ''),
                userPhone: String(data.userPhone || ''),
                method: (data.method as DepositRequest['method']) || 'bKash',
                amount: Number(data.amount ?? 0),
                paymentTransactionId: String(data.paymentTransactionId || ''),
                paymentReference: String(data.paymentReference || ''),
                status: (data.status as DepositRequest['status']) || 'pending',
                credited: Boolean(data.credited),
                adminNote: data.adminNote ? String(data.adminNote) : undefined,
                verifiedByAdminEmail: data.verifiedByAdminEmail
                  ? String(data.verifiedByAdminEmail)
                  : undefined,
                verifiedAt: data.verifiedAt ? formatTimestamp(data.verifiedAt) : undefined,
                requestedAt: formatTimestamp(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setDepositRequests(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.depositRequests)
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user]);

  const todayDhakaKey = getDhakaDayKey();

  const claimedBonusToday = useMemo(() => {
    if (!isLiveFirestore) return false;
    return (
      wallet.lastBonusDate === todayDhakaKey ||
      dailyBonusClaims.some((claim) => claim.dayKey === todayDhakaKey)
    );
  }, [isLiveFirestore, wallet.lastBonusDate, dailyBonusClaims, todayDhakaKey]);

  const bonusDays = useMemo<DailyBonusDay[]>(() => {
    const schedule =
      platformSettings.dailyBonusStreakRewards.length === 7
        ? platformSettings.dailyBonusStreakRewards
        : [5, 10, 12, 15, 20, 25, 50];

    if (!isLiveFirestore) {
      return userService.getDailyBonusSchedule().map((item, idx) => ({
        ...item,
        amount: schedule[idx] ?? item.amount,
      }));
    }

    const streak = wallet.currentStreak;
    return schedule.map((amount, idx) => {
      const dayNum = idx + 1;
      let status: DailyBonusDay['status'] = 'locked';
      if (claimedBonusToday) {
        status = dayNum <= streak ? 'claimed' : 'locked';
      } else {
        const activeDay = (streak % 7) + 1;
        if (dayNum < activeDay) status = 'claimed';
        else if (dayNum === activeDay) status = 'available';
        else status = 'locked';
      }
      return {
        day: dayNum,
        label: DAY_LABELS[idx] || `দিন ${dayNum}`,
        amount,
        status,
      };
    });
  }, [isLiveFirestore, platformSettings.dailyBonusStreakRewards, wallet.currentStreak, claimedBonusToday]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const updateProfile = async (patch: Partial<UserProfile>) => {
    if (user && db) {
      await authService.updateUserProfileDoc(user.uid, {
        name: patch.name ?? profile.name,
        phone: patch.phone ?? profile.phone,
        district: patch.district ?? profile.district,
        avatarUrl: patch.avatarUrl ?? profile.avatarUrl,
      });
    } else {
      setProfile((prev) => ({ ...prev, ...patch }));
    }
  };

  const markNotificationRead = async (id: string) => {
    if (user && db) {
      try {
        await updateDoc(doc(db, FIREBASE_COLLECTIONS.notifications, id), { read: true });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `${FIREBASE_COLLECTIONS.notifications}/${id}`
        );
      }
    } else {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    }
  };

  const markAllNotificationsRead = async () => {
    if (user && db) {
      const firestoreDb = db;
      const unread = notifications.filter((n) => !n.read);
      if (unread.length === 0) return;
      const batch = writeBatch(firestoreDb);
      unread.forEach((n) => {
        batch.update(doc(firestoreDb, FIREBASE_COLLECTIONS.notifications, n.id), { read: true });
      });
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, FIREBASE_COLLECTIONS.notifications);
      }
    } else {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const addSupportTicket = async (
    ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>
  ) => {
    if (user && db) {
      try {
        await addDoc(collection(db, FIREBASE_COLLECTIONS.supportTickets), {
          userId: user.uid,
          subject: ticket.subject.trim().slice(0, 160),
          category: ticket.category.trim().slice(0, 80),
          message: ticket.message.trim().slice(0, 2000),
          status: 'open',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, FIREBASE_COLLECTIONS.supportTickets);
      }
    } else {
      const newTicket: SupportTicket = {
        ...ticket,
        id: `TKT-${Math.floor(420 + Math.random() * 500)}`,
        status: 'open',
        createdAt: 'এইমাত্র',
      };
      setTickets((prev) => [newTicket, ...prev]);
    }
  };

  const updateAdminUserStatus = async (id: string, status: UserProfile['status']) => {
    if (isAdmin && db) {
      try {
        await updateDoc(doc(db, FIREBASE_COLLECTIONS.users, id), {
          accountStatus: status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.users}/${id}`);
      }
    } else {
      setAdminUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)));
    }
  };

  const addAdCampaign = async (ad: Omit<AdCampaign, 'id' | 'viewsCount' | 'createdAt'>) => {
    if (isAdmin && db) {
      try {
        await addDoc(collection(db, FIREBASE_COLLECTIONS.advertisements), {
          title: ad.title.trim().slice(0, 160),
          titleEn: ad.titleEn.trim().slice(0, 160),
          advertiser: ad.advertiser.trim().slice(0, 120),
          category: ad.category,
          durationSec: Number(ad.durationSec),
          reward: Number(ad.reward),
          viewsCount: 0,
          maxViews: Number(ad.maxViews),
          dailyRemaining: Number(ad.dailyRemaining),
          status: ad.status,
          accentColor: ad.accentColor,
          description: ad.description.trim().slice(0, 500),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, FIREBASE_COLLECTIONS.advertisements);
      }
    } else {
      const next: AdCampaign = {
        ...ad,
        id: `AD-${Math.floor(110 + Math.random() * 880)}`,
        viewsCount: 0,
        createdAt: 'আজ',
      };
      setAds((prev) => [next, ...prev]);
    }
  };

  const toggleAdStatus = async (id: string) => {
    const existingAd = ads.find((a) => a.id === id);
    if (!existingAd) return;
    const nextStatus = existingAd.status === 'active' ? 'paused' : 'active';
    if (isAdmin && db) {
      try {
        await updateDoc(doc(db, FIREBASE_COLLECTIONS.advertisements, id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `${FIREBASE_COLLECTIONS.advertisements}/${id}`
        );
      }
    } else {
      setAds((prev) => prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)));
    }
  };

  const deleteAdCampaign = async (id: string) => {
    if (isAdmin && db) {
      try {
        await deleteDoc(doc(db, FIREBASE_COLLECTIONS.advertisements, id));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `${FIREBASE_COLLECTIONS.advertisements}/${id}`
        );
      }
    } else {
      setAds((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const addSurvey = async (survey: Omit<SurveyItem, 'id' | 'completions'>) => {
    if (isAdmin && db) {
      try {
        await addDoc(collection(db, FIREBASE_COLLECTIONS.surveys), {
          title: survey.title.trim().slice(0, 160),
          partner: survey.partner.trim().slice(0, 120),
          category: survey.category,
          durationMin: Number(survey.durationMin),
          questionsCount: Number(survey.questionsCount),
          reward: Number(survey.reward),
          completions: 0,
          status: survey.status,
          description: survey.description.trim().slice(0, 500),
          sampleQuestions: survey.sampleQuestions.slice(0, 20),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, FIREBASE_COLLECTIONS.surveys);
      }
    } else {
      const next: SurveyItem = {
        ...survey,
        id: `SRV-${Math.floor(210 + Math.random() * 780)}`,
        completions: 0,
      };
      setSurveys((prev) => [next, ...prev]);
    }
  };

  const toggleSurveyStatus = async (id: string) => {
    const existingSurvey = surveys.find((s) => s.id === id);
    if (!existingSurvey) return;
    const nextStatus = existingSurvey.status === 'active' ? 'paused' : 'active';
    if (isAdmin && db) {
      try {
        await updateDoc(doc(db, FIREBASE_COLLECTIONS.surveys, id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.surveys}/${id}`);
      }
    } else {
      setSurveys((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    }
  };

  const updateWithdrawalStatus = async (
    id: string,
    status: 'approved' | 'rejected',
    note?: string
  ) => {
    if (isAdmin && db) {
      await functionsService.reviewWithdrawalRequest({
        requestId: id,
        status,
        note: (note ?? '').slice(0, 300),
      });
    } else {
      setWithdrawals((prev) =>
        prev.map((w) => (w.id === id ? { ...w, status, note: note || w.note } : w))
      );
    }
  };

  const updatePlatformSettings = async (next: PlatformSettings) => {
    if (isAdmin && db) {
      try {
        await setDoc(
          doc(db, FIREBASE_COLLECTIONS.settings, 'platform'),
          {
            ...next,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `${FIREBASE_COLLECTIONS.settings}/platform`
        );
      }
    } else {
      setPlatformSettings(next);
    }
  };

  return (
    <AppStateContext.Provider
      value={{
        isLiveFirestore,
        wallet,
        profile,
        updateProfile,
        activities,
        adSessions,
        adCompletions,
        surveyCompletions,
        dailyBonusClaims,
        notifications,
        unreadNotificationsCount,
        markNotificationRead,
        markAllNotificationsRead,
        bonusDays,
        claimedBonusToday,
        todayDhakaKey,
        tickets,
        addSupportTicket,
        referrals,
        adminUsers,
        updateAdminUserStatus,
        ads,
        addAdCampaign,
        toggleAdStatus,
        deleteAdCampaign,
        surveys,
        addSurvey,
        toggleSurveyStatus,
        withdrawals,
        depositRequests,
        updateWithdrawalStatus,
        transactions,
        platformSettings,
        updatePlatformSettings,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
