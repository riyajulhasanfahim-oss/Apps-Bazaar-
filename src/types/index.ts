export type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket' | 'Bank';

export type ActivityCategory = 'ad_view' | 'survey' | 'bonus' | 'referral' | 'withdraw' | 'deposit';

export type AdProvider = 'google_admob' | 'unity_ads' | 'applovin' | 'custom_ssv';

export type SurveyProvider =
  | 'direct_verified'
  | 'cpx_research'
  | 'bitlabs'
  | 'pollfish'
  | 'custom_postback';

export type RecordStatus =
  | 'completed'
  | 'pending'
  | 'approved'
  | 'paid'
  | 'rejected'
  | 'active'
  | 'paused'
  | 'suspended';

export interface WalletData {
  userId: string;
  availableBalance: number;
  totalEarnings: number;
  totalWithdrawals: number;
  pendingWithdrawalAmount: number;
  totalDeposits?: number;
  todayEarnings: number;
  adEarnings?: number;
  surveyEarnings?: number;
  bonusEarnings?: number;
  referralEarnings?: number;
  dailyAdsWatched: number;
  lastAdDate?: string;
  currentStreak: number;
  lastBonusDate?: string;
  totalReferrals: number;
}

export interface UserProfile {
  id: string;
  uid?: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  avatarInitials: string;
  avatarUrl?: string;
  referralCode: string;
  referredBy?: string;
  joinedDate: string;
  createdAtMs?: number;
  verified: boolean;
  availableBalance: number;
  todayEarnings: number;
  totalEarnings: number;
  totalWithdrawals?: number;
  pendingWithdrawalAmount?: number;
  totalDeposits?: number;
  totalReferrals: number;
  dailyAdsWatched: number;
  dailyAdsLimit: number;
  currentStreak: number;
  status: 'active' | 'suspended' | 'pending';
}

export interface AdCampaign {
  id: string;
  title: string;
  titleEn: string;
  advertiser: string;
  category: 'video' | 'brand' | 'app' | 'promo';
  durationSec: number;
  reward: number;
  viewsCount: number;
  maxViews: number;
  dailyLimit?: number;
  dailyRemaining: number;
  imageUrl?: string;
  adProvider?: AdProvider;
  adUnitId?: string;
  status: 'active' | 'paused';
  accentColor: string;
  description: string;
  createdAt: string;
}

export interface AdSessionRecord {
  id: string;
  userId: string;
  adId: string;
  adTitle: string;
  provider: AdProvider;
  adUnitId?: string;
  reward: number;
  requiredDurationSec: number;
  nonce: string;
  status: 'pending' | 'verified' | 'expired' | 'rejected';
  providerTransactionId?: string;
  startedAt: string;
  startedAtMs: number;
  expiresAtMs: number;
  verifiedAt?: string;
}

export interface SurveyItem {
  id: string;
  title: string;
  partner: string;
  category: 'consumer' | 'tech' | 'lifestyle' | 'finance';
  durationMin: number;
  questionsCount: number;
  reward: number;
  completions: number;
  status: 'active' | 'paused';
  description: string;
  surveyUrl?: string;
  provider?: SurveyProvider;
  sampleQuestions: {
    id: string;
    prompt: string;
    options: string[];
  }[];
  createdAt?: string;
}

export interface SurveyCompletionRecord {
  id: string;
  userId: string;
  userName?: string;
  surveyId: string;
  surveyTitle?: string;
  status: 'pending' | 'completed' | 'rejected';
  provider?: string;
  providerTransactionId?: string;
  rewardCredited: number;
  startedAt?: string;
  completedAt: string;
  completedAtMs: number;
}

export interface AdCompletionRecord {
  id: string;
  userId: string;
  adId: string;
  adTitle?: string;
  sessionId?: string;
  provider?: string;
  providerTransactionId?: string;
  verifiedByProvider?: boolean;
  rewardCredited: number;
  completedAt: string;
  completedAtMs: number;
}

export interface DailyBonusClaimRecord {
  id: string;
  userId: string;
  dayKey: string;
  streakDay: number;
  rewardAmount: number;
  claimedAt: string;
  claimedAtMs: number;
}

export interface DailyBonusDay {
  day: number;
  label: string;
  amount: number;
  status: 'claimed' | 'available' | 'locked';
}

export interface ActivityRecord {
  id: string;
  title: string;
  description?: string;
  category: ActivityCategory;
  method?: PaymentMethod | 'System';
  amount: number;
  isCredit: boolean;
  timestamp: string;
  dateLabel: string;
  createdAtMs?: number;
  status: 'completed' | 'pending' | 'rejected';
  reference?: string;
}

export interface ReferralMember {
  id: string;
  referrerId?: string;
  referrerName?: string;
  referrerCode?: string;
  referredUserId?: string;
  name: string;
  phoneMasked: string;
  joinedDate: string;
  createdAtMs?: number;
  status: 'active' | 'pending';
  rewardCredited?: boolean;
  requiredAds?: number;
  qualifiedAt?: string;
  commissionEarned: number;
  adsCompleted: number;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  method: PaymentMethod;
  accountNumber: string;
  amount: number;
  fee: number;
  netAmount: number;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  idempotencyKey?: string;
  refunded?: boolean;
  settled?: boolean;
  requestedAt: string;
  createdAtMs?: number;
  paidAt?: string;
  transactionReference?: string;
  note?: string;
}

export type MobileWalletMethod = 'bKash' | 'Nagad' | 'Rocket';

export interface DepositRequest {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  method: MobileWalletMethod;
  amount: number;
  paymentTransactionId: string;
  paymentReference: string;
  status: 'pending' | 'approved' | 'rejected';
  credited: boolean;
  adminNote?: string;
  verifiedByAdminEmail?: string;
  verifiedAt?: string;
  requestedAt: string;
  createdAtMs?: number;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  userName: string;
  title?: string;
  description?: string;
  type: ActivityCategory;
  method?: PaymentMethod | 'System';
  amount: number;
  isCredit: boolean;
  status: 'completed' | 'pending' | 'rejected';
  createdAt: string;
  createdAtMs?: number;
  reference: string;
}

export interface NotificationItem {
  id: string;
  userId?: string;
  title: string;
  message: string;
  category: 'earning' | 'withdraw' | 'system' | 'bonus';
  timeAgo: string;
  createdAtMs?: number;
  read: boolean;
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: 'open' | 'resolved' | 'in_progress';
  createdAt: string;
  reply?: string;
}

export interface PlatformSettings {
  appName: string;
  supportEmail: string;
  supportPhone: string;
  adViewRewardDefault: number;
  referralCommissionPercent: number;
  referralSignupBonus: number;
  referralRewardsEnabled: boolean;
  referralMinAdsRequired: number;
  referralRequireVerifiedEmail: boolean;
  dailyBonusEnabled: boolean;
  dailyBonusBaseReward: number;
  dailyBonusStreakRewards: number[];
  minWithdrawAmount: number;
  maxWithdrawAmount: number;
  withdrawFeePercent: number;
  dailyAdLimitPerUser: number;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  methodsEnabled: {
    bKash: boolean;
    Nagad: boolean;
    Rocket: boolean;
  };
}

export interface AdminLogRecord {
  id: string;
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
  createdAt: string;
  createdAtMs: number;
}
