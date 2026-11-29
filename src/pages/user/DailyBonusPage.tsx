import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, Check, Clock, Flame, Gift, Loader2, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { functionsService } from '../../services/functionsService';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

/**
 * Computes HH:MM:SS remaining until next Asia/Dhaka midnight (UTC+6).
 */
function getCountdownToDhakaMidnight(): string {
  const nowMs = Date.now();
  const dhakaOffsetMs = 6 * 60 * 60 * 1000;
  const dhakaNow = new Date(nowMs + dhakaOffsetMs);
  const nextMidnightUtcMs =
    Date.UTC(
      dhakaNow.getUTCFullYear(),
      dhakaNow.getUTCMonth(),
      dhakaNow.getUTCDate() + 1,
      0,
      0,
      0
    ) - dhakaOffsetMs;
  const diffSec = Math.max(0, Math.floor((nextMidnightUtcMs - nowMs) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export function DailyBonusPage() {
  const {
    bonusDays,
    claimedBonusToday,
    dailyBonusClaims,
    profile,
    wallet,
    surveyCompletions,
    referrals,
    platformSettings,
    isLiveFirestore,
  } = useAppState();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [claiming, setClaiming] = useState(false);
  const [countdown, setCountdown] = useState<string>(() => getCountdownToDhakaMidnight());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCountdown(getCountdownToDhakaMidnight());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const availableDay = useMemo(
    () => bonusDays.find((d) => d.status === 'available'),
    [bonusDays]
  );

  const nextDayNumber = availableDay?.day ?? ((wallet.currentStreak % 7) + 1);
  const todayRewardAmount =
    availableDay?.amount ??
    platformSettings.dailyBonusStreakRewards[nextDayNumber - 1] ??
    platformSettings.dailyBonusBaseReward;

  const daysRemainingToDay7 = Math.max(0, 7 - wallet.currentStreak);

  const dailyTasks = useMemo(() => {
    const adsDone = profile.dailyAdsWatched >= 10;
    const surveyCount = surveyCompletions.filter((s) => s.status === 'completed').length;
    const refCount = isLiveFirestore ? referrals.length : profile.totalReferrals;

    return [
      {
        id: 't1',
        title: 'প্রতিদিন অ্যাপে চেক-ইন করুন',
        progress: `${claimedBonusToday ? '১' : '০'} / ১`,
        done: claimedBonusToday,
        bonus: todayRewardAmount,
      },
      {
        id: 't2',
        title: 'কমপক্ষে ১০টি বিজ্ঞাপন দেখুন',
        progress: `${profile.dailyAdsWatched} / 10`,
        done: adsDone,
        bonus: platformSettings.adViewRewardDefault * 10,
      },
      {
        id: 't3',
        title: '১টি সার্ভে সম্পূর্ণ করুন',
        progress: `${Math.min(1, surveyCount)} / 1`,
        done: surveyCount >= 1,
        bonus: 25,
      },
      {
        id: 't4',
        title: 'নতুন ১ জন বন্ধুকে রেফার করুন',
        progress: `${Math.min(1, refCount)} / 1`,
        done: refCount >= 1,
        bonus: platformSettings.referralSignupBonus,
      },
    ];
  }, [
    claimedBonusToday,
    todayRewardAmount,
    profile.dailyAdsWatched,
    profile.totalReferrals,
    surveyCompletions,
    referrals.length,
    isLiveFirestore,
    platformSettings.adViewRewardDefault,
    platformSettings.referralSignupBonus,
  ]);

  const handleClaimDailyBonus = async () => {
    if (!isAuthenticated) {
      showToast({
        title: 'বোনাস সংগ্রহের জন্য লগইন করুন',
        description: 'সার্ভার-ভেরিফায়েড দৈনিক চেক-ইন বোনাস পেতে সাইন ইন প্রয়োজন।',
        variant: 'warning',
      });
      return;
    }

    if (!platformSettings.dailyBonusEnabled) {
      showToast({
        title: 'দৈনিক বোনাস সাময়িকভাবে বন্ধ আছে',
        description: 'অ্যাডমিন সেটিংস থেকে দৈনিক বোনাস বর্তমানে নিষ্ক্রিয় রয়েছে।',
        variant: 'warning',
      });
      return;
    }

    if (claimedBonusToday) {
      showToast({
        title: 'আজকের চেক-ইন ইতিমধ্যেই সম্পন্ন হয়েছে',
        description: `পরবর্তী চেক-ইন আনলক হবে ${countdown} পর।`,
        variant: 'info',
      });
      return;
    }

    setClaiming(true);
    try {
      const res = await functionsService.claimDailyBonus();
      showToast({
        title: 'দৈনিক বোনাস ওয়ালেটে যুক্ত হয়েছে',
        description: res.message,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'দৈনিক বোনাস সংগ্রহ করা যায়নি',
        description:
          err instanceof Error
            ? err.message
            : 'দৈনিক বোনাস কেবল ডিপ্লয় করা Firebase Cloud Functions দ্বারা প্রদান করা হয়।',
        variant: 'error',
      });
    } finally {
      setClaiming(false);
    }
  };

  const claimDisabled =
    claiming || claimedBonusToday || !platformSettings.dailyBonusEnabled || platformSettings.maintenanceMode;

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="দৈনিক বোনাস পান"
        subtitle="ধারাবাহিক চেক-ইন করে ৭ দিনের বিশেষ রিওয়ার্ড আনলক করুন"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Streak Hero Summary + Live Countdown */}
        <section className="banner-gradient text-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_10px_24px_rgba(190,0,96,0.22)]">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Flame className="w-8 h-8 text-[#FFE033]" />
            </div>
            <div>
              <p className="text-xs text-white/85">ধারাবাহিক লগইন স্ট্রিক</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5">
                {wallet.currentStreak} দিন
              </h2>
              <p className="text-xs text-white/90 mt-1 flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#FFE033]" />
                <span>
                  {claimedBonusToday
                    ? `পরবর্তী চেক-ইন: ${countdown}`
                    : `৭ম দিনের মেগা বোনাসে পৌঁছাতে আরও ${daysRemainingToDay7} দিন বাকি`}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <button
              type="button"
              disabled={claimDisabled}
              onClick={handleClaimDailyBonus}
              className="min-h-[46px] px-6 rounded-full bg-[#FFE033] hover:brightness-105 text-[#1D1219] font-bold text-sm shadow-md transition-all disabled:opacity-65 whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
            >
              {claiming && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {!platformSettings.dailyBonusEnabled
                  ? 'দৈনিক বোনাস বন্ধ রয়েছে'
                  : claimedBonusToday
                    ? `আজকের বোনাস সংগৃহীত (${countdown})`
                    : `দিন ${nextDayNumber} চেক-ইন করুন (${formatTaka(todayRewardAmount, false)})`}
              </span>
            </button>
            {!isAuthenticated && (
              <Link to="/login" className="text-xs font-semibold text-white/90 underline">
                চেক-ইন করতে লগইন করুন
              </Link>
            )}
          </div>
        </section>

        {/* 7-Day Bonus Calendar Grid */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#1D1219]">৭ দিনের ধারাবাহিক চেক-ইন তালিকা</h3>
            <span className="text-xs font-medium text-[#7A6873] tabular-nums">
              রিসেট কাউন্টডাউন: {countdown} (BST)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {bonusDays.map((item) => (
              <div
                key={item.day}
                className={cn(
                  'rounded-2xl p-3.5 text-center border flex flex-col items-center justify-between gap-2 transition-colors',
                  item.status === 'claimed' && 'bg-[#FFF5FA] border-[#F4C2DC]',
                  item.status === 'available' && 'bg-[#E60073] border-[#E60073] text-white shadow-md',
                  item.status === 'locked' && 'bg-[#FAF7F9] border-[#EFE3EA] text-[#7A6873]'
                )}
              >
                <span
                  className={cn(
                    'text-xs font-semibold',
                    item.status === 'available' ? 'text-white/90' : 'text-[#665560]'
                  )}
                >
                  {item.label}
                </span>
                <div
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center',
                    item.status === 'claimed' && 'bg-emerald-100 text-emerald-700',
                    item.status === 'available' && 'bg-white/20 text-[#FFE033]',
                    item.status === 'locked' && 'bg-[#EFE3EA] text-[#94808C]'
                  )}
                >
                  {item.status === 'claimed' ? (
                    <Check className="w-5 h-5 stroke-[2.6]" />
                  ) : item.status === 'available' ? (
                    <Gift className="w-5 h-5" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                </div>
                <p
                  className={cn(
                    'text-sm font-extrabold tabular-nums',
                    item.status === 'available' ? 'text-white' : 'text-[#1D1219]'
                  )}
                >
                  {formatTaka(item.amount, false)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Live Daily Bonus Reward History */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-[#E60073]" />
              <span>দৈনিক বোনাস ইতিহাস</span>
            </h3>
            <span className="text-xs font-semibold text-[#7A6873] tabular-nums">
              মোট {dailyBonusClaims.length} বার সংগৃহীত
            </span>
          </div>

          {dailyBonusClaims.length === 0 ? (
            <EmptyState
              title="এখনো কোনো চেক-ইন ইতিহাস নেই"
              description="প্রতিদিন চেক-ইন করে বোনাস সংগ্রহ করলে আপনার সার্ভার-ভেরিফায়েড ইতিহাস এখানে জমা হবে।"
            />
          ) : (
            <div className="divide-y divide-[#F6E3ED]">
              {dailyBonusClaims.slice(0, 14).map((claim) => (
                <div
                  key={claim.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1D1219]">
                      দিন {claim.streakDay} ধারাবাহিক চেক-ইন বোনাস
                    </p>
                    <p className="text-xs text-[#7A6873] mt-0.5 tabular-nums">
                      তারিখ: {claim.dayKey} · {claim.claimedAt}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-[#15803D] tabular-nums">
                    +{formatTaka(claim.rewardAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Daily Bonus Milestone Tasks */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-3.5">
          <h3 className="text-base font-bold text-[#1D1219]">দৈনিক মাইলস্টোন অগ্রগতি</h3>
          <div className="divide-y divide-[#F6E3ED]">
            {dailyTasks.map((task) => (
              <div
                key={task.id}
                className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1D1219]">{task.title}</p>
                  <p className="text-xs text-[#7A6873] mt-0.5 tabular-nums">
                    অগ্রগতি: {task.progress} · আনুমানিক রিওয়ার্ড {formatTaka(task.bonus, false)}
                  </p>
                </div>
                <span
                  className={cn(
                    'text-xs font-bold whitespace-nowrap shrink-0',
                    task.done ? 'text-emerald-700' : 'text-[#E60073]'
                  )}
                >
                  {task.done ? 'সম্পন্ন' : 'বাকি আছে'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
