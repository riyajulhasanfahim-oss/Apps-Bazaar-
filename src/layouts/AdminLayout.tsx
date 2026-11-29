import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Bell,
  ClipboardList,
  ExternalLink,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PlaySquare,
  Settings,
  Share2,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { AdminDataProvider, useAdminData } from '../hooks/useAdminData';
import { useToast } from '../hooks/useToast';
import { cn } from '../utils/cn';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'ড্যাশবোর্ড', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'ব্যবহারকারী', icon: Users, end: false },
  { to: '/admin/ads', label: 'বিজ্ঞাপন', icon: PlaySquare, end: false },
  { to: '/admin/surveys', label: 'সার্ভে', icon: ClipboardList, end: false },
  { to: '/admin/withdrawals', label: 'উইথড্র অনুরোধ', icon: WalletCards, end: false },
  { to: '/admin/deposits', label: 'ডিপোজিট যাচাই', icon: ArrowDownToLine, end: false },
  { to: '/admin/referrals', label: 'রেফারেল', icon: Share2, end: false },
  { to: '/admin/transactions', label: 'লেনদেন', icon: ArrowLeftRight, end: false },
  { to: '/admin/notifications', label: 'নোটিফিকেশন', icon: Bell, end: false },
  { to: '/admin/settings', label: 'সেটিংস', icon: Settings, end: false },
  { to: '/admin/logs', label: 'অডিট লগ', icon: History, end: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/admin': 'ড্যাশবোর্ড সারসংক্ষেপ',
  '/admin/users': 'ব্যবহারকারী ব্যবস্থাপনা',
  '/admin/ads': 'বিজ্ঞাপন ব্যবস্থাপনা',
  '/admin/surveys': 'সার্ভে ব্যবস্থাপনা',
  '/admin/withdrawals': 'উইথড্র ব্যবস্থাপনা',
  '/admin/deposits': 'ডিপোজিট যাচাইকরণ',
  '/admin/transactions': 'লেনদেন ব্যবস্থাপনা',
  '/admin/referrals': 'রেফারেল ব্যবস্থাপনা',
  '/admin/notifications': 'নোটিফিকেশন ব্যবস্থাপনা',
  '/admin/settings': 'ওয়েবসাইট সেটিংস',
  '/admin/logs': 'অ্যাডমিন অডিট লগ',
};

function getAdminInitials(name?: string, email?: string): string {
  const source = (name && name !== 'Admin' ? name : email || 'AD').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function AdminShell() {
  const { admin, logout } = useAdminAuth();
  const { stats, settings } = useAdminData();
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'অ্যাডমিন কনসোল';
  const adminInitials = getAdminInitials(admin?.name, admin?.email);

  const handleLogout = async () => {
    await logout();
    showToast({ title: 'অ্যাডমিন প্যানেল থেকে লগআউট সম্পন্ন হয়েছে', variant: 'info' });
    navigate('/admin/login');
  };

  const renderNavLinks = (onClickItem?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="অ্যাডমিন নেভিগেশন">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const badgeCount =
          item.to === '/admin/withdrawals'
            ? stats.pendingWithdrawalsCount
            : item.to === '/admin/deposits'
              ? stats.pendingDepositsCount
              : 0;
        const showPendingCount = badgeCount > 0;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClickItem}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between gap-2 px-3.5 min-h-[42px] py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap',
                isActive
                  ? 'bg-[#E60073] text-white font-semibold shadow-[0_6px_14px_rgba(230,0,115,0.22)]'
                  : 'text-[#54414C] hover:bg-[#FFF0F7] hover:text-[#E60073]'
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {showPendingCount && (
                  <span
                    className={cn(
                      'text-xs font-mono font-bold tabular-nums shrink-0',
                      isActive ? 'text-white/95' : 'text-[#E60073]'
                    )}
                  >
                    {badgeCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#FCF6F9] text-[#1D1219] flex overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] lg:shrink-0 bg-white border-r border-[#F0D6E4] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#F4DCE8] flex items-center gap-3">
          <BrandLogo size="sm" variant="on-white" />
          <div className="min-w-0">
            <p className="text-base font-extrabold tracking-tight text-[#1D1219] font-[var(--font-display)] truncate">
              {settings.appName || 'Ad View Earn'}
            </p>
            <p className="text-xs font-medium text-[#E60073]">অ্যাডমিন কনসোল</p>
          </div>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-[#F4DCE8] space-y-1.5">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-3.5 min-h-[40px] py-2 rounded-xl text-xs font-semibold text-[#54414C] hover:bg-[#FFF0F7] hover:text-[#E60073] transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>ইউজার অ্যাপে ফিরে যান</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3.5 min-h-[40px] py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#1D1219]/45 backdrop-blur-[2px] flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-[276px] max-w-[85vw] bg-white h-full flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#F4DCE8] flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo size="sm" variant="on-white" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold font-[var(--font-display)] truncate">
                    {settings.appName || 'Ad View Earn'}
                  </p>
                  <p className="text-[11px] font-semibold text-[#E60073]">অ্যাডমিন কনসোল</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#665560] hover:bg-[#FFF0F7]"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="p-3 border-t border-[#F4DCE8] space-y-1.5">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 px-3.5 min-h-[42px] py-2 rounded-xl text-xs font-semibold text-[#54414C] hover:bg-[#FFF0F7]"
              >
                <ExternalLink className="w-4 h-4" />
                <span>ইউজার অ্যাপে ফিরে যান</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3.5 min-h-[42px] py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                <span>লগআউট</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#F0D6E4] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl border border-[#F0D6E4] flex items-center justify-center text-[#1D1219] hover:bg-[#FFF0F7]"
              aria-label="মেনু খুলুন"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#7D6874] hidden sm:block">অ্যাডমিন / {pageTitle}</p>
              <h1 className="text-base sm:text-lg font-bold text-[#1D1219] truncate leading-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#F0D6E4] text-xs font-semibold text-[#54414C] hover:border-[#E60073] hover:text-[#E60073] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>ইউজার প্যানেল</span>
            </Link>
            <div className="flex items-center gap-2.5 pl-2 sm:border-l sm:border-[#F0D6E4]">
              <div className="w-9 h-9 rounded-full brand-gradient text-white text-xs font-bold flex items-center justify-center shrink-0">
                {adminInitials}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-bold text-[#1D1219] leading-tight">
                  {admin?.name || 'অ্যাডমিন'}
                </p>
                <p className="text-[11px] text-[#7D6874] leading-tight truncate max-w-[160px]">
                  {admin?.email || admin?.role}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminLayout() {
  const { isAuthenticated, loading } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCF6F9] flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-7 h-7 text-[#E60073] animate-spin" />
        <p className="text-sm font-semibold text-[#6E5966]">Firebase অ্যাডমিন সেশন যাচাই হচ্ছে...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <AdminDataProvider>
      <AdminShell />
    </AdminDataProvider>
  );
}
