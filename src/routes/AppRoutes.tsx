import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { UserLayout } from '../layouts/UserLayout';

const LoginPage = lazy(() =>
  import('../pages/user/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('../pages/user/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/user/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);

const HomePage = lazy(() =>
  import('../pages/user/HomePage').then((m) => ({ default: m.HomePage }))
);
const WatchAdsPage = lazy(() =>
  import('../pages/user/WatchAdsPage').then((m) => ({ default: m.WatchAdsPage }))
);
const SurveysPage = lazy(() =>
  import('../pages/user/SurveysPage').then((m) => ({ default: m.SurveysPage }))
);
const DailyBonusPage = lazy(() =>
  import('../pages/user/DailyBonusPage').then((m) => ({ default: m.DailyBonusPage }))
);
const ReferralPage = lazy(() =>
  import('../pages/user/ReferralPage').then((m) => ({ default: m.ReferralPage }))
);
const EarningsPage = lazy(() =>
  import('../pages/user/EarningsPage').then((m) => ({ default: m.EarningsPage }))
);
const WalletPage = lazy(() =>
  import('../pages/user/WalletPage').then((m) => ({ default: m.WalletPage }))
);
const WithdrawPage = lazy(() =>
  import('../pages/user/WithdrawPage').then((m) => ({ default: m.WithdrawPage }))
);
const NotificationsPage = lazy(() =>
  import('../pages/user/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ProfilePage = lazy(() =>
  import('../pages/user/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('../pages/user/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const SupportPage = lazy(() =>
  import('../pages/user/SupportPage').then((m) => ({ default: m.SupportPage }))
);

const AdminLoginPage = lazy(() =>
  import('../pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('../pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminUsersPage = lazy(() =>
  import('../pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminAdsPage = lazy(() =>
  import('../pages/admin/AdminAdsPage').then((m) => ({ default: m.AdminAdsPage }))
);
const AdminSurveysPage = lazy(() =>
  import('../pages/admin/AdminSurveysPage').then((m) => ({ default: m.AdminSurveysPage }))
);
const AdminWithdrawalsPage = lazy(() =>
  import('../pages/admin/AdminWithdrawalsPage').then((m) => ({ default: m.AdminWithdrawalsPage }))
);
const AdminDepositsPage = lazy(() =>
  import('../pages/admin/AdminDepositsPage').then((m) => ({ default: m.AdminDepositsPage }))
);
const AdminTransactionsPage = lazy(() =>
  import('../pages/admin/AdminTransactionsPage').then((m) => ({
    default: m.AdminTransactionsPage,
  }))
);
const AdminReferralsPage = lazy(() =>
  import('../pages/admin/AdminReferralsPage').then((m) => ({ default: m.AdminReferralsPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('../pages/admin/AdminNotificationsPage').then((m) => ({
    default: m.AdminNotificationsPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import('../pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminLogsPage = lazy(() =>
  import('../pages/admin/AdminLogsPage').then((m) => ({ default: m.AdminLogsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="w-11 h-11 rounded-2xl bg-[#FFEBF4] text-[#E60073] flex items-center justify-center shadow-xs">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
      <p className="text-sm font-semibold text-[#6E5966]">লোড হচ্ছে...</p>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        {/* Firebase User Authentication Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* Separate Admin Interface */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="ads" element={<AdminAdsPage />} />
          <Route path="surveys" element={<AdminSurveysPage />} />
          <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
          <Route path="deposits" element={<AdminDepositsPage />} />
          <Route path="transactions" element={<AdminTransactionsPage />} />
          <Route path="referrals" element={<AdminReferralsPage />} />
          <Route path="notifications" element={<AdminNotificationsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="logs" element={<AdminLogsPage />} />
        </Route>

        {/* User Panel Interface */}
        <Route path="/" element={<UserLayout />}>
          <Route index element={<HomePage />} />
          <Route path="watch-ads" element={<WatchAdsPage />} />
          <Route path="surveys" element={<SurveysPage />} />
          <Route path="daily-bonus" element={<DailyBonusPage />} />
          <Route path="referral" element={<ReferralPage />} />
          <Route path="earnings" element={<EarningsPage />} />
          <Route path="wallet" element={<WalletPage />} />
          <Route path="withdraw" element={<WithdrawPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="support" element={<SupportPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
