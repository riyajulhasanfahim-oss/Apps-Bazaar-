import { ArrowRight, BarChart3, Bell, Eye, Headphones, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ActivityRow } from '../../components/user/ActivityRow';
import { BalanceCard } from '../../components/user/BalanceCard';
import { PromoBanner } from '../../components/user/PromoBanner';
import {
  BlueWalletIcon,
  ClapperPlayIcon,
  EarningsChartIcon,
  GiftBonusIcon,
  ReferralsGroupIcon,
  SettingsGearIcon,
  SupportHeadsetIcon,
  SurveyChecklistIcon,
} from '../../components/user/QuickActionIcons';
import { useAppState } from '../../hooks/useAppState';
import { formatTaka } from '../../utils/format';

const QUICK_ACTIONS = [
  { to: '/watch-ads', label: 'ভিডিও দেখুন এবং আয় করুন', Icon: ClapperPlayIcon },
  { to: '/surveys', label: 'সার্ভে পূরণ করে আয় করুন', Icon: SurveyChecklistIcon },
  { to: '/daily-bonus', label: 'দৈনিক বোনাস পান', Icon: GiftBonusIcon },
  { to: '/wallet', label: 'অ্যাড ফান্ডস', Icon: BlueWalletIcon },
  { to: '/referral', label: 'আমার রেফারেল', Icon: ReferralsGroupIcon },
  { to: '/earnings', label: 'আমার আয়', Icon: EarningsChartIcon },
  { to: '/support', label: 'সাপোর্ট', Icon: SupportHeadsetIcon },
  { to: '/settings', label: 'সেটিংস', Icon: SettingsGearIcon },
];

export function HomePage() {
  const { profile, activities, unreadNotificationsCount, platformSettings } = useAppState();

  return (
    <div className="min-h-full bg-[#FDF7FA] lg:space-y-6">
      {/* Pink bKash-Inspired Top Header + Floating Balance Card */}
      <section className="brand-header-gradient text-white px-4 pt-5 pb-8 sm:px-6 lg:rounded-3xl lg:pt-6 lg:pb-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" variant="on-pink" />
            <div className="min-w-0">
              <h1 className="text-[21px] sm:text-2xl font-extrabold tracking-tight leading-tight font-[var(--font-display)] truncate">
                {platformSettings.appName || 'Ad View Earn'}
              </h1>
              <p className="text-xs sm:text-[13px] text-white/90 font-medium truncate">
                বিজ্ঞাপন দেখুন • পয়সা উপার্জন করুন
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/notifications"
              className="relative min-w-[44px] min-h-[44px] rounded-full bg-white text-[#1D1219] flex items-center justify-center shadow-md hover:scale-[1.03] transition-transform focus-visible:outline-2 focus-visible:outline-white"
              aria-label="নোটিফিকেশন"
            >
              <Bell className="w-5 h-5 stroke-[2.2]" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#E60039] text-white text-[11px] font-bold flex items-center justify-center border-2 border-white tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </Link>
            <Link
              to="/support"
              className="min-w-[44px] min-h-[44px] rounded-full bg-white text-[#E60073] flex items-center justify-center shadow-md hover:scale-[1.03] transition-transform focus-visible:outline-2 focus-visible:outline-white"
              aria-label="সাপোর্ট"
            >
              <Headphones className="w-5 h-5 stroke-[2.2]" />
            </Link>
          </div>
        </div>

        <div className="mt-5">
          <BalanceCard balance={profile.availableBalance} />
        </div>
      </section>

      {/* Curved White Main Sheet */}
      <div className="-mt-4 lg:mt-0 bg-white rounded-t-[28px] lg:rounded-3xl lg:border lg:border-[#F3DCE8] px-4 pt-6 pb-8 sm:px-6 space-y-6">
        {/* 8 Quick Actions Grid + Desktop Balanced Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-6 space-y-6 lg:space-y-0 items-center">
          <div className="lg:col-span-7">
            <div className="grid grid-cols-4 gap-x-2 gap-y-5 sm:gap-x-4">
              {QUICK_ACTIONS.map(({ to, label, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex flex-col items-center text-center focus-visible:outline-2 focus-visible:outline-[#E60073] rounded-2xl p-1"
                >
                  <div className="w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-full bg-[#FFF0F7] group-hover:bg-[#FFE0F0] group-active:scale-95 transition-all flex items-center justify-center shadow-[0_4px_12px_rgba(230,0,115,0.08)]">
                    <Icon />
                  </div>
                  <span className="mt-2 text-[12px] sm:text-[13px] font-semibold text-[#1D1219] leading-[1.3] group-hover:text-[#E60073] transition-colors">
                    {label}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <PromoBanner />
          </div>
        </div>

        {/* 3-Column Pink Summary Stat Strip */}
        <section
          aria-label="আয়ের সারসংক্ষেপ"
          className="bg-[#FFEBF4] rounded-2xl px-3 py-4 sm:px-5 sm:py-5 grid grid-cols-3 divide-x divide-[#F3BBD6]"
        >
          <div className="flex flex-col items-center text-center px-1.5">
            <Eye className="w-5 h-5 text-[#E60073] mb-1" />
            <p className="text-[12px] sm:text-[13px] font-medium text-[#523E49]">আজকের আয়</p>
            <p className="text-[17px] sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-0.5 font-[var(--font-display)]">
              {formatTaka(profile.todayEarnings)}
            </p>
          </div>

          <div className="flex flex-col items-center text-center px-1.5">
            <BarChart3 className="w-5 h-5 text-[#E60073] mb-1" />
            <p className="text-[12px] sm:text-[13px] font-medium text-[#523E49]">মোট আয়</p>
            <p className="text-[17px] sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-0.5 font-[var(--font-display)]">
              {formatTaka(profile.totalEarnings)}
            </p>
          </div>

          <div className="flex flex-col items-center text-center px-1.5">
            <Users className="w-5 h-5 text-[#E60073] mb-1" />
            <p className="text-[12px] sm:text-[13px] font-medium text-[#523E49]">মোট রেফারেল</p>
            <p className="text-[17px] sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-0.5">
              {profile.totalReferrals} জন
            </p>
          </div>
        </section>

        {/* Recent Activities */}
        <section aria-label="সাম্প্রতিক কার্যক্রম" className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1219]">সাম্প্রতিক কার্যক্রম</h2>
            <Link
              to="/earnings"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFEBF4] hover:bg-[#FFD9EC] text-[#E60073] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {activities.length === 0 ? (
            <div className="rounded-2xl border border-[#F3DCE8] bg-[#FFF9FC] p-6 text-center space-y-1">
              <p className="text-sm font-bold text-[#1D1219]">এখনো কোনো কার্যক্রম নেই</p>
              <p className="text-xs text-[#6E5966]">
                বিজ্ঞাপন দেখুন, সার্ভে পূরণ করুন অথবা দৈনিক বোনাস সংগ্রহ করে আয় শুরু করুন।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activities.slice(0, 4).map((activity) => (
                <ActivityRow key={activity.id} activity={activity} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
