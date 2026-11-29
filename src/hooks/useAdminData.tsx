import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  type Timestamp,
} from 'firebase/firestore';
import { INITIAL_PLATFORM_SETTINGS } from '../data/sampleData';
import { OperationType, db, handleFirestoreError } from '../services/firebase';
import { FIREBASE_COLLECTIONS } from '../services/firebaseConfig';
import type {
  AdCampaign,
  AdCompletionRecord,
  AdminLogRecord,
  DepositRequest,
  NotificationItem,
  PlatformSettings,
  ReferralMember,
  SurveyCompletionRecord,
  SurveyItem,
  TransactionRecord,
  UserProfile,
  WalletData,
  WithdrawalRequest,
} from '../types';
import { useAdminAuth } from './useAdminAuth';

export interface AdminDashboardStats {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  totalAdViews: number;
  totalEarnings: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsAmount: number;
  completedWithdrawalsCount: number;
  completedWithdrawalsAmount: number;
  pendingDepositsCount: number;
  pendingDepositsAmount: number;
  approvedDepositsAmount: number;
  totalReferralRewards: number;
}

interface AdminDataContextValue {
  loading: boolean;
  users: UserProfile[];
  walletsMap: Record<string, WalletData>;
  ads: AdCampaign[];
  adCompletions: AdCompletionRecord[];
  surveys: SurveyItem[];
  surveyCompletions: SurveyCompletionRecord[];
  withdrawals: WithdrawalRequest[];
  depositRequests: DepositRequest[];
  transactions: TransactionRecord[];
  referrals: ReferralMember[];
  settings: PlatformSettings;
  settingsLoadedFromFirestore: boolean;
  notifications: NotificationItem[];
  adminLogs: AdminLogRecord[];
  stats: AdminDashboardStats;
}

const AdminDataContext = createContext<AdminDataContextValue | null>(null);

function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  const maybeTs = ts as Timestamp;
  if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
  if (typeof maybeTs.toDate === 'function') return maybeTs.toDate().getTime();
  return 0;
}

function formatTs(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') return ts;
  const maybeTs = ts as Timestamp;
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return '—';
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'U';
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function AdminDataProvider({ children }: { children: React.ReactNode }) {
  const { admin, isAuthenticated } = useAdminAuth();

  const [rawUsers, setRawUsers] = useState<UserProfile[]>([]);
  const [walletsMap, setWalletsMap] = useState<Record<string, WalletData>>({});
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [adCompletions, setAdCompletions] = useState<AdCompletionRecord[]>([]);
  const [surveys, setSurveys] = useState<SurveyItem[]>([]);
  const [surveyCompletions, setSurveyCompletions] = useState<SurveyCompletionRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralMember[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(() => ({
    ...INITIAL_PLATFORM_SETTINGS,
    dailyBonusStreakRewards: [...INITIAL_PLATFORM_SETTINGS.dailyBonusStreakRewards],
    methodsEnabled: { ...INITIAL_PLATFORM_SETTINGS.methodsEnabled },
  }));
  const [settingsLoadedFromFirestore, setSettingsLoadedFromFirestore] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLogRecord[]>([]);

  const [loadedFlags, setLoadedFlags] = useState({
    users: false,
    wallets: false,
    ads: false,
    surveys: false,
    withdrawals: false,
    transactions: false,
  });

  useEffect(() => {
    if (!isAuthenticated || !admin || !db) {
      return;
    }

    const firestore = db;
    const unsubs: Array<() => void> = [];

    // 1. Users
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.users), limit(500)),
        (snap) => {
          const rows: UserProfile[] = snap.docs
            .map((d) => {
              const data = d.data();
              const name = String(data.name || 'Unnamed User');
              return {
                id: d.id,
                uid: d.id,
                name,
                email: String(data.email || ''),
                phone: String(data.phone || ''),
                district: String(data.district || '—'),
                avatarInitials: getInitials(name),
                avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
                referralCode: String(data.referralCode || '—'),
                referredBy: data.referredBy ? String(data.referredBy) : undefined,
                joinedDate: formatTs(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                verified: true,
                availableBalance: 0,
                todayEarnings: 0,
                totalEarnings: 0,
                totalWithdrawals: 0,
                pendingWithdrawalAmount: 0,
                totalReferrals: 0,
                dailyAdsWatched: 0,
                dailyAdsLimit: 30,
                currentStreak: 0,
                status: (data.accountStatus as UserProfile['status']) || 'active',
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setRawUsers(rows);
          setLoadedFlags((prev) => ({ ...prev, users: true }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.users)
      )
    );

    // 2. Wallets (joined live with users)
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.wallets), limit(500)),
        (snap) => {
          const nextMap: Record<string, WalletData> = {};
          snap.docs.forEach((d) => {
            const data = d.data();
            nextMap[d.id] = {
              userId: d.id,
              availableBalance: Number(data.availableBalance ?? 0),
              totalEarnings: Number(data.totalEarnings ?? 0),
              totalWithdrawals: Number(data.totalWithdrawals ?? 0),
              pendingWithdrawalAmount: Number(data.pendingWithdrawalAmount ?? 0),
              totalDeposits: Number(data.totalDeposits ?? 0),
              todayEarnings: Number(data.todayEarnings ?? 0),
              dailyAdsWatched: Number(data.dailyAdsWatched ?? 0),
              currentStreak: Number(data.currentStreak ?? 0),
              totalReferrals: Number(data.totalReferrals ?? 0),
            };
          });
          setWalletsMap(nextMap);
          setLoadedFlags((prev) => ({ ...prev, wallets: true }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.wallets)
      )
    );

    // 3. Advertisements
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.advertisements), limit(300)),
        (snap) => {
          const rows: AdCampaign[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || ''),
                titleEn: String(data.titleEn || data.title || ''),
                advertiser: String(data.advertiser || ''),
                category: (data.category as AdCampaign['category']) || 'video',
                durationSec: Number(data.durationSec ?? 30),
                reward: Number(data.reward ?? 0),
                viewsCount: Number(data.viewsCount ?? 0),
                maxViews: Number(data.maxViews ?? 1000),
                dailyLimit: Number(data.dailyLimit ?? data.dailyRemaining ?? 10),
                dailyRemaining: Number(data.dailyRemaining ?? data.dailyLimit ?? 10),
                imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
                adProvider: (data.adProvider as AdCampaign['adProvider']) || 'google_admob',
                adUnitId: data.adUnitId ? String(data.adUnitId) : undefined,
                status: (data.status as AdCampaign['status']) || 'active',
                accentColor: String(data.accentColor || '#E60073'),
                description: String(data.description || ''),
                createdAt: formatTs(data.createdAt),
              };
            })
            .sort((a, b) => a.title.localeCompare(b.title));
          setAds(rows);
          setLoadedFlags((prev) => ({ ...prev, ads: true }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.advertisements)
      )
    );

    // 4. Ad Completions
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.adCompletions), limit(500)),
        (snap) => {
          const rows: AdCompletionRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || ''),
                adId: String(data.adId || ''),
                rewardCredited: Number(data.rewardCredited ?? 0),
                completedAt: formatTs(data.completedAt),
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

    // 5. Surveys
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.surveys), limit(300)),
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
              reward: Number(data.reward ?? 0),
              completions: Number(data.completions ?? 0),
              status: (data.status as SurveyItem['status']) || 'active',
              description: String(data.description || ''),
              surveyUrl: data.surveyUrl ? String(data.surveyUrl) : undefined,
              provider: (data.provider as SurveyItem['provider']) || 'direct_verified',
              sampleQuestions: Array.isArray(data.sampleQuestions) ? data.sampleQuestions : [],
              createdAt: formatTs(data.createdAt),
            };
          });
          setSurveys(rows);
          setLoadedFlags((prev) => ({ ...prev, surveys: true }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.surveys)
      )
    );

    // 6. Survey Completions
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.surveyCompletions), limit(500)),
        (snap) => {
          const rows: SurveyCompletionRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              const completedMs = toTimestampMs(data.completedAt);
              const startedMs = toTimestampMs(data.startedAt);
              return {
                id: d.id,
                userId: String(data.userId || ''),
                userName: data.userName ? String(data.userName) : undefined,
                surveyId: String(data.surveyId || ''),
                surveyTitle: data.surveyTitle ? String(data.surveyTitle) : undefined,
                status: (data.status as SurveyCompletionRecord['status']) || 'completed',
                provider: data.provider ? String(data.provider) : undefined,
                providerTransactionId: data.providerTransactionId
                  ? String(data.providerTransactionId)
                  : undefined,
                rewardCredited: Number(data.rewardCredited ?? 0),
                startedAt: data.startedAt ? formatTs(data.startedAt) : undefined,
                completedAt: data.completedAt
                  ? formatTs(data.completedAt)
                  : formatTs(data.startedAt),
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

    // 7. Withdrawal Requests
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.withdrawalRequests), limit(500)),
        (snap) => {
          const rows: WithdrawalRequest[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || ''),
                userName: String(data.userName || 'Unknown User'),
                userPhone: String(data.userPhone || ''),
                method: (data.method as WithdrawalRequest['method']) || 'bKash',
                accountNumber: String(data.accountNumber || ''),
                amount: Number(data.amount ?? 0),
                fee: Number(data.fee ?? 0),
                netAmount: Number(data.netAmount ?? 0),
                status: (data.status as WithdrawalRequest['status']) || 'pending',
                requestedAt: formatTs(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                paidAt: data.paidAt ? formatTs(data.paidAt) : undefined,
                transactionReference: data.transactionReference
                  ? String(data.transactionReference)
                  : undefined,
                note: data.note ? String(data.note) : undefined,
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setWithdrawals(rows);
          setLoadedFlags((prev) => ({ ...prev, withdrawals: true }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.withdrawalRequests)
      )
    );

    // 7B. Deposit Requests
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.depositRequests), limit(500)),
        (snap) => {
          const rows: DepositRequest[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || ''),
                userName: String(data.userName || 'Unknown User'),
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
                verifiedAt: data.verifiedAt ? formatTs(data.verifiedAt) : undefined,
                requestedAt: formatTs(data.createdAt),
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

    // 8. Transactions
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.transactions), limit(500)),
        (snap) => {
          const rows: TransactionRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || ''),
                userName: String(data.userName || data.userId || 'User'),
                title: data.title ? String(data.title) : undefined,
                description: data.description ? String(data.description) : undefined,
                type: (data.type as TransactionRecord['type']) || 'ad_view',
                method: (data.method as TransactionRecord['method']) || 'System',
                amount: Number(data.amount ?? 0),
                isCredit: Boolean(data.isCredit),
                status: (data.status as TransactionRecord['status']) || 'completed',
                createdAt: formatTs(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                reference: String(data.reference || d.id.slice(0, 10)),
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setTransactions(rows);
          setLoadedFlags((prev) => ({ ...prev, transactions: true }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.transactions)
      )
    );

    // 9. Referrals (all platform referrals)
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.referrals), limit(500)),
        (snap) => {
          const rows: ReferralMember[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                referrerId: data.referrerId ? String(data.referrerId) : undefined,
                referrerName: data.referrerName ? String(data.referrerName) : undefined,
                referrerCode: data.referrerCode ? String(data.referrerCode) : undefined,
                referredUserId: data.referredUserId ? String(data.referredUserId) : undefined,
                name: String(data.referredName || 'Invited Member'),
                phoneMasked: String(data.phoneMasked || '—'),
                joinedDate: formatTs(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                status: (data.status as ReferralMember['status']) || 'pending',
                rewardCredited: Boolean(data.rewardCredited),
                requiredAds: Number(data.requiredAds ?? 3),
                qualifiedAt: data.qualifiedAt ? formatTs(data.qualifiedAt) : undefined,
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

    // 10. Platform Settings
    unsubs.push(
      onSnapshot(
        doc(firestore, FIREBASE_COLLECTIONS.settings, 'platform'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setSettings({
              appName: String(data.appName ?? INITIAL_PLATFORM_SETTINGS.appName),
              supportEmail: String(data.supportEmail ?? INITIAL_PLATFORM_SETTINGS.supportEmail),
              supportPhone: String(data.supportPhone ?? INITIAL_PLATFORM_SETTINGS.supportPhone),
              adViewRewardDefault: Number(
                data.adViewRewardDefault ?? INITIAL_PLATFORM_SETTINGS.adViewRewardDefault
              ),
              referralCommissionPercent: Number(
                data.referralCommissionPercent ?? INITIAL_PLATFORM_SETTINGS.referralCommissionPercent
              ),
              referralSignupBonus: Number(
                data.referralSignupBonus ?? INITIAL_PLATFORM_SETTINGS.referralSignupBonus
              ),
              referralRewardsEnabled:
                data.referralRewardsEnabled !== undefined
                  ? Boolean(data.referralRewardsEnabled)
                  : true,
              referralMinAdsRequired: Number(
                data.referralMinAdsRequired ?? INITIAL_PLATFORM_SETTINGS.referralMinAdsRequired
              ),
              referralRequireVerifiedEmail: Boolean(
                data.referralRequireVerifiedEmail ??
                  INITIAL_PLATFORM_SETTINGS.referralRequireVerifiedEmail
              ),
              dailyBonusEnabled:
                data.dailyBonusEnabled !== undefined ? Boolean(data.dailyBonusEnabled) : true,
              dailyBonusBaseReward: Number(
                data.dailyBonusBaseReward ?? INITIAL_PLATFORM_SETTINGS.dailyBonusBaseReward
              ),
              dailyBonusStreakRewards:
                Array.isArray(data.dailyBonusStreakRewards) && data.dailyBonusStreakRewards.length === 7
                  ? data.dailyBonusStreakRewards.map((v: unknown) => Number(v) || 0)
                  : [...INITIAL_PLATFORM_SETTINGS.dailyBonusStreakRewards],
              minWithdrawAmount: Number(
                data.minWithdrawAmount ?? INITIAL_PLATFORM_SETTINGS.minWithdrawAmount
              ),
              maxWithdrawAmount: Number(
                data.maxWithdrawAmount ?? INITIAL_PLATFORM_SETTINGS.maxWithdrawAmount
              ),
              withdrawFeePercent: Number(
                data.withdrawFeePercent ?? INITIAL_PLATFORM_SETTINGS.withdrawFeePercent
              ),
              dailyAdLimitPerUser: Number(
                data.dailyAdLimitPerUser ?? INITIAL_PLATFORM_SETTINGS.dailyAdLimitPerUser
              ),
              maintenanceMode: Boolean(data.maintenanceMode ?? false),
              registrationEnabled:
                data.registrationEnabled !== undefined ? Boolean(data.registrationEnabled) : true,
              methodsEnabled: {
                bKash: Boolean(data.methodsEnabled?.bKash ?? true),
                Nagad: Boolean(data.methodsEnabled?.Nagad ?? true),
                Rocket: Boolean(data.methodsEnabled?.Rocket ?? true),
              },
            });
            setSettingsLoadedFromFirestore(true);
          } else {
            setSettingsLoadedFromFirestore(false);
          }
        },
        (error) =>
          handleFirestoreError(error, OperationType.GET, `${FIREBASE_COLLECTIONS.settings}/platform`)
      )
    );

    // 11. Admin Audit Logs
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.adminLogs), limit(200)),
        (snap) => {
          const rows: AdminLogRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                adminUid: String(data.adminUid || ''),
                adminEmail: String(data.adminEmail || ''),
                action: String(data.action || ''),
                targetType: (data.targetType as AdminLogRecord['targetType']) || 'settings',
                targetId: String(data.targetId || ''),
                details: String(data.details || ''),
                createdAt: formatTs(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setAdminLogs(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.adminLogs)
      )
    );

    // 12. Platform Notifications (recent dispatches for Admin Notifications view)
    unsubs.push(
      onSnapshot(
        query(collection(firestore, FIREBASE_COLLECTIONS.notifications), limit(250)),
        (snap) => {
          const rows: NotificationItem[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId || ''),
                title: String(data.title || ''),
                message: String(data.message || ''),
                category: (data.category as NotificationItem['category']) || 'system',
                timeAgo: formatTs(data.createdAt),
                createdAtMs: toTimestampMs(data.createdAt),
                read: Boolean(data.read),
              };
            })
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setNotifications(rows);
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, FIREBASE_COLLECTIONS.notifications)
      )
    );

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [isAuthenticated, admin]);

  // Join Users with real-time Wallets
  const users = useMemo<UserProfile[]>(() => {
    return rawUsers.map((u) => {
      const w = walletsMap[u.id];
      return {
        ...u,
        availableBalance: w?.availableBalance ?? 0,
        totalEarnings: w?.totalEarnings ?? 0,
        totalWithdrawals: w?.totalWithdrawals ?? 0,
        pendingWithdrawalAmount: w?.pendingWithdrawalAmount ?? 0,
        totalDeposits: w?.totalDeposits ?? 0,
        todayEarnings: w?.todayEarnings ?? 0,
        dailyAdsWatched: w?.dailyAdsWatched ?? 0,
        dailyAdsLimit: settings.dailyAdLimitPerUser,
        currentStreak: w?.currentStreak ?? 0,
        totalReferrals: w?.totalReferrals ?? 0,
      };
    });
  }, [rawUsers, walletsMap, settings.dailyAdLimitPerUser]);

  // Real-time computed statistics (ZERO hardcoded production numbers)
  const stats = useMemo<AdminDashboardStats>(() => {
    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const blockedUsers = users.filter((u) => u.status === 'suspended').length;

    const adViewsFromAds = ads.reduce((sum, ad) => sum + ad.viewsCount, 0);
    const totalAdViews = Math.max(adViewsFromAds, adCompletions.length);

    const earningsFromWallets = Object.values(walletsMap).reduce(
      (sum, w) => sum + w.totalEarnings,
      0
    );
    const earningsFromTx = transactions
      .filter((t) => t.isCredit && t.status === 'completed' && t.type !== 'deposit')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalEarnings = earningsFromWallets > 0 ? earningsFromWallets : earningsFromTx;

    const pendingWdrs = withdrawals.filter((w) => w.status === 'pending');
    const completedWdrs = withdrawals.filter((w) => w.status === 'paid' || w.status === 'approved');

    const pendingDeps = depositRequests.filter((d) => d.status === 'pending');
    const approvedDeps = depositRequests.filter((d) => d.status === 'approved');

    const referralRewardsFromRefDocs = referrals.reduce((sum, r) => sum + r.commissionEarned, 0);
    const referralRewardsFromTx = transactions
      .filter((t) => t.type === 'referral' && t.status === 'completed')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalReferralRewards = Math.max(referralRewardsFromRefDocs, referralRewardsFromTx);

    return {
      totalUsers,
      activeUsers,
      blockedUsers,
      totalAdViews,
      totalEarnings,
      pendingWithdrawalsCount: pendingWdrs.length,
      pendingWithdrawalsAmount: pendingWdrs.reduce((s, w) => s + w.amount, 0),
      completedWithdrawalsCount: completedWdrs.length,
      completedWithdrawalsAmount: completedWdrs.reduce((s, w) => s + w.amount, 0),
      pendingDepositsCount: pendingDeps.length,
      pendingDepositsAmount: pendingDeps.reduce((s, d) => s + d.amount, 0),
      approvedDepositsAmount: approvedDeps.reduce((s, d) => s + d.amount, 0),
      totalReferralRewards,
    };
  }, [users, ads, adCompletions, walletsMap, transactions, withdrawals, depositRequests, referrals]);

  const loading = !(
    loadedFlags.users &&
    loadedFlags.wallets &&
    loadedFlags.ads &&
    loadedFlags.surveys &&
    loadedFlags.withdrawals &&
    loadedFlags.transactions
  );

  return (
    <AdminDataContext.Provider
      value={{
        loading,
        users,
        walletsMap,
        ads,
        adCompletions,
        surveys,
        surveyCompletions,
        withdrawals,
        depositRequests,
        transactions,
        referrals,
        settings,
        settingsLoadedFromFirestore,
        notifications,
        adminLogs,
        stats,
      }}
    >
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData(): AdminDataContextValue {
  const ctx = useContext(AdminDataContext);
  if (!ctx) {
    throw new Error('useAdminData must be used within AdminDataProvider');
  }
  return ctx;
}
