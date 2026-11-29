/**
 * Firebase Collection Paths & Environment Contract
 */

export interface FirebaseConfigContract {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export const FIREBASE_COLLECTIONS = {
  users: 'users',
  wallets: 'wallets',
  transactions: 'transactions',
  advertisements: 'advertisements',
  adSessions: 'ad_sessions',
  adCompletions: 'ad_completions',
  surveys: 'surveys',
  surveyCompletions: 'survey_completions',
  dailyBonusClaims: 'daily_bonus_claims',
  referrals: 'referrals',
  withdrawalRequests: 'withdrawal_requests',
  depositRequests: 'deposit_requests',
  notifications: 'notifications',
  supportTickets: 'support_tickets',
  settings: 'settings',
  admins: 'admins',
  adminLogs: 'admin_logs',
} as const;

export function getFirebaseEnvConfig(): FirebaseConfigContract {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
    firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '',
  };
}

export function isFirebaseEnvProvided(): boolean {
  const cfg = getFirebaseEnvConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}
