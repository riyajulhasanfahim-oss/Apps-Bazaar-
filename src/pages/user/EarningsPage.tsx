import { useMemo, useState } from 'react';
import { ClipboardCheck, Gift, PlaySquare, Search, TrendingUp, Users, Wallet } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { ActivityRow } from '../../components/user/ActivityRow';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { WEEKLY_EARNINGS_CHART } from '../../data/sampleData';
import { useAppState } from '../../hooks/useAppState';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

const EARNING_FILTERS = [
  { id: 'all', label: 'সব' },
  { id: 'ad_view', label: 'বিজ্ঞাপন' },
  { id: 'survey', label: 'সার্ভে' },
  { id: 'bonus', label: 'বোনাস' },
  { id: 'referral', label: 'রেফারেল' },
  { id: 'withdraw', label: 'উইথড্র' },
];

const BN_DAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

export function EarningsPage() {
  const { profile, wallet, activities, adCompletions, surveyCompletions, dailyBonusClaims, isLiveFirestore } =
    useAppState();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const breakdown = useMemo(() => {
    const sumByCat = (cat: string) =>
      activities
        .filter((a) => a.category === cat && a.isCredit && a.status === 'completed')
        .reduce((sum, a) => sum + a.amount, 0);

    const adFromDocs = adCompletions.reduce((s, c) => s + c.rewardCredited, 0);
    const surveyFromDocs = surveyCompletions
      .filter((c) => c.status === 'completed')
      .reduce((s, c) => s + c.rewardCredited, 0);
    const bonusFromDocs = dailyBonusClaims.reduce((s, c) => s + c.rewardAmount, 0);

    const adEarnings = isLiveFirestore
      ? Math.max(wallet.adEarnings ?? 0, adFromDocs, sumByCat('ad_view'))
      : sumByCat('ad_view');

    const surveyEarnings = isLiveFirestore
      ? Math.max(wallet.surveyEarnings ?? 0, surveyFromDocs, sumByCat('survey'))
      : sumByCat('survey');

    const bonusEarnings = isLiveFirestore
      ? Math.max(wallet.bonusEarnings ?? 0, bonusFromDocs, sumByCat('bonus'))
      : sumByCat('bonus');

    const referralEarnings = isLiveFirestore
      ? Math.max(wallet.referralEarnings ?? 0, sumByCat('referral'))
      : sumByCat('referral');

    const totalEarnings = isLiveFirestore
      ? Math.max(
          wallet.totalEarnings,
          adEarnings + surveyEarnings + bonusEarnings + referralEarnings
        )
      : profile.totalEarnings;

    return {
      totalEarnings,
      adEarnings,
      surveyEarnings,
      bonusEarnings,
      referralEarnings,
    };
  }, [
    activities,
    adCompletions,
    surveyCompletions,
    dailyBonusClaims,
    wallet,
    profile.totalEarnings,
    isLiveFirestore,
  ]);

  const weeklyChart = useMemo(() => {
    if (!isLiveFirestore) {
      return WEEKLY_EARNINGS_CHART;
    }

    const now = new Date();
    const buckets: { day: string; key: string; amount: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      buckets.push({
        day: i === 0 ? 'আজ' : BN_DAYS[d.getDay()],
        key,
        amount: 0,
      });
    }

    const map = new Map(buckets.map((b) => [b.key, b]));
    activities.forEach((act) => {
      if (!act.isCredit || act.status !== 'completed' || !act.createdAtMs) return;
      const d = new Date(act.createdAtMs);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = map.get(key);
      if (bucket) {
        bucket.amount += act.amount;
      }
    });

    return buckets;
  }, [isLiveFirestore, activities]);

  const weeklyTotal = weeklyChart.reduce((sum, b) => sum + b.amount, 0);
  const maxAmount = Math.max(1, ...weeklyChart.map((d) => d.amount));

  const filtered = activities.filter((item) => {
    const matchesCat = filter === 'all' || item.category === filter;
    const matchesQuery =
      !query.trim() ||
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      (item.reference ?? '').toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="আমার আয়"
        subtitle="বিজ্ঞাপন, সার্ভে, দৈনিক বোনাস ও রেফারেল আয়ের সম্পূর্ণ বিশ্লেষণ"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Total Earnings Highlight + 4 Source Breakdown Cards */}
        <section className="space-y-3">
          <div className="bg-white border border-[#F3D8E6] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF0F7] text-[#E60073] flex items-center justify-center shrink-0">
                <Wallet className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#665560]">সর্বমোট আয় (Total Earnings)</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] tabular-nums font-[var(--font-display)]">
                  {formatTaka(breakdown.totalEarnings)}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#665560]">আজকের আয়</p>
              <p className="text-lg font-extrabold text-[#E60073] tabular-nums">
                {formatTaka(profile.todayEarnings)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-[#665560]">
                <PlaySquare className="w-3.5 h-3.5 text-[#E60073]" />
                <span>বিজ্ঞাপন আয়</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-1.5 font-[var(--font-display)]">
                {formatTaka(breakdown.adEarnings)}
              </p>
            </div>
            <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-[#665560]">
                <ClipboardCheck className="w-3.5 h-3.5 text-[#E60073]" />
                <span>সার্ভে আয়</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-1.5 font-[var(--font-display)]">
                {formatTaka(breakdown.surveyEarnings)}
              </p>
            </div>
            <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-[#665560]">
                <Gift className="w-3.5 h-3.5 text-[#E60073]" />
                <span>দৈনিক বোনাস আয়</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-1.5 font-[var(--font-display)]">
                {formatTaka(breakdown.bonusEarnings)}
              </p>
            </div>
            <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-[#665560]">
                <Users className="w-3.5 h-3.5 text-[#E60073]" />
                <span>রেফারেল আয়</span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-1.5 font-[var(--font-display)]">
                {formatTaka(breakdown.referralEarnings)}
              </p>
            </div>
          </div>
        </section>

        {/* 7-Day Real-Time Visual Bar Chart */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#E60073]" />
              <span>গত ৭ দিনের আয়ের ধারা</span>
            </h2>
            <span className="text-xs text-[#7A6873] tabular-nums">
              মোট {formatTaka(weeklyTotal)}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-40 pt-4">
            {weeklyChart.map((bar, idx) => {
              const heightPct =
                bar.amount > 0 ? Math.max(16, Math.round((bar.amount / maxAmount) * 100)) : 8;
              const isToday = idx === weeklyChart.length - 1;
              return (
                <div
                  key={`${bar.day}-${idx}`}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <span className="text-[11px] font-semibold text-[#5E4A56] tabular-nums">
                    ৳{bar.amount.toFixed(0)}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 flex items-end">
                    <div
                      className={cn(
                        'w-full rounded-t-xl transition-all',
                        isToday ? 'brand-gradient shadow-sm' : 'bg-[#F9C6E0] hover:bg-[#F29AC7]'
                      )}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-xs',
                      isToday ? 'font-bold text-[#E60073]' : 'text-[#7A6873]'
                    )}
                  >
                    {bar.day}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Complete Earning History */}
        <section className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#FFEBF4] rounded-xl overflow-x-auto">
              {EARNING_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    filter === f.id
                      ? 'bg-[#E60073] text-white'
                      : 'text-[#5C4854] hover:text-[#1D1219]'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-[#8C7583] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="বিবরণ বা রেফারেন্স খুঁজুন"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#EAD0DE] bg-white text-sm focus:outline-none focus:border-[#E60073]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="কোনো আয়ের ইতিহাস পাওয়া যায়নি"
              description="বিজ্ঞাপন, সার্ভে, দৈনিক বোনাস বা রেফারেল থেকে আয় যুক্ত হলে সম্পূর্ণ ইতিহাস এখানে দেখা যাবে।"
            />
          ) : (
            <div className="space-y-2.5">
              {filtered.map((act) => (
                <ActivityRow key={act.id} activity={act} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
