import {
  AlertTriangle,
  Bell,
  ClipboardList,
  Gift,
  Headphones,
  Home,
  PlayCircle,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
  Wallet,
  ArrowUpRight,
  LogIn,
  LogOut,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { FirebaseSetupBanner } from '../components/common/FirebaseSetupBanner';
import { useAppState } from '../hooks/useAppState';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { cn } from '../utils/cn';
import { formatTaka } from '../utils/format';

const BOTTOM_TABS = [
  { to: '/', label: 'হোম', icon: Home, end: true },
  { to: '/watch-ads', label: 'এড ভিউ', icon: PlayCircle, end: false },
  { to: '/daily-bonus', label: 'বোনাস', icon: Gift, end: false },
  { to: '/profile', label: 'প্রোফাইল', icon: User, end: false },
];

const DESKTOP_NAV = [
  { to: '/', label: 'হোম ড্যাশবোর্ড', icon: Home, end: true },
  { to: '/watch-ads', label: 'ভিডিও বিজ্ঞাপন', icon: PlayCircle, end: false },
  { to: '/surveys', label: 'সার্ভে', icon: ClipboardList, end: false },
  { to: '/daily-bonus', label: 'দৈনিক বোনাস', icon: Gift, end: false },
  { to: '/referral', label: 'আমার রেফারেল', icon: Users, end: false },
  { to: '/earnings', label: 'আমার আয়', icon: TrendingUp, end: false },
  { to: '/wallet', label: 'ওয়ালেট ও অ্যাড ফান্ডস', icon: Wallet, end: false },
  { to: '/withdraw', label: 'উইথড্র করুন', icon: ArrowUpRight, end: false },
  { to: '/notifications', label: 'নোটিফিকেশন', icon: Bell, end: false },
  { to: '/profile', label: 'প্রোফাইল', icon: User, end: false },
  { to: '/settings', label: 'সেটিংস', icon: Settings, end: false },
  { to: '/support', label: 'সাপোর্ট', icon: Headphones, end: false },
];

export function UserLayout() {
  const { profile, unreadNotificationsCount, platformSettings } = useAppState();
  const { isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    showToast({ title: 'অ্যাকাউন্ট থেকে লগআউট হয়েছে', variant: 'info' });
  };

  return (
    <div className="min-h-screen bg-[#FDF7FA] text-[#1D1219] lg:flex overflow-x-hidden">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[272px] lg:shrink-0 bg-white border-r border-[#F3D8E6] sticky top-0 h-screen">
        <div className="brand-header-gradient px-5 py-5 text-white">
          <Link to="/" className="flex items-center gap-3">
            <BrandLogo size="sm" variant="on-pink" />
            <div className="min-w-0">
              <p className="text-lg font-extrabold tracking-tight leading-none font-[var(--font-display)] truncate">
                {platformSettings.appName || 'Ad View Earn'}
              </p>
              <p className="text-[11px] text-white/85 mt-1 truncate">বিজ্ঞাপন দেখুন • আয় করুন</p>
            </div>
          </Link>

          <div className="mt-4 bg-white/15 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-white/80">ব্যালেন্স</p>
              <p className="text-base font-bold tabular-nums font-[var(--font-display)] truncate">
                {formatTaka(profile.availableBalance)}
              </p>
            </div>
            <Link
              to="/withdraw"
              className="px-3 py-1.5 rounded-full bg-white text-[#E60073] text-xs font-bold hover:bg-[#FFF0F7] transition-colors whitespace-nowrap shrink-0"
            >
              উইথড্র
            </Link>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="User navigation">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const isNotif = item.to === '/notifications';
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#FFF0F7] text-[#E60073] font-semibold'
                      : 'text-[#55444E] hover:bg-[#FDF6FA] hover:text-[#1D1219]'
                  )
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {isNotif && unreadNotificationsCount > 0 && (
                  <span className="text-[11px] font-bold bg-[#E60073] text-white min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#F4DCE8] space-y-2">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 w-full min-h-[40px] px-3 py-2 rounded-xl bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>লগআউট করুন</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 w-full min-h-[40px] px-3 py-2 rounded-xl brand-gradient text-xs font-bold text-white hover:brightness-105 transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>লগইন / রেজিস্টার</span>
            </Link>
          )}
          <Link
            to="/admin/login"
            className="flex items-center justify-center gap-2 w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#F0C7DC] text-xs font-semibold text-[#7A4B63] hover:bg-[#FFF0F7] hover:text-[#E60073] transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>অ্যাডমিন প্যানেল (/admin)</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <FirebaseSetupBanner />
        {platformSettings.maintenanceMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-center gap-2 text-center">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold">
              প্ল্যাটফর্ম বর্তমানে মেইনটেন্যান্স মোডে রয়েছে — রিওয়ার্ড ক্লেইম ও উইথড্র সাময়িকভাবে বন্ধ আছে।
            </span>
          </div>
        )}
        <main className="flex-1 pb-[82px] lg:pb-10 lg:px-8 lg:pt-6">
          <div className="w-full max-w-5xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Fixed Bottom Navigation (Mobile & Tablet) */}
      <nav
        aria-label="প্রধান নেভিগেশন"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#F2DAE6] shadow-[0_-4px_20px_rgba(29,18,25,0.06)] pb-safe"
      >
        <div className="grid grid-cols-4 items-stretch h-[64px] max-w-xl mx-auto">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.end
              ? location.pathname === tab.to
              : location.pathname.startsWith(tab.to);

            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors',
                  isActive ? 'text-[#E60073]' : 'text-[#55444E] hover:text-[#1D1219]'
                )}
              >
                <Icon
                  className={cn(
                    'w-[22px] h-[22px] transition-transform',
                    isActive && 'scale-105 stroke-[2.4]'
                  )}
                />
                <span
                  className={cn(
                    'text-[11px] leading-none whitespace-nowrap',
                    isActive ? 'font-bold' : 'font-medium'
                  )}
                >
                  {tab.label}
                </span>
                {isActive && (
                  <span
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-[3px] rounded-t-full bg-[#E60073]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
