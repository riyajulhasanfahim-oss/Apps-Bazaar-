import { useEffect, useMemo, useState } from 'react';
import { Award, Loader2, Save, Share2, Users } from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

export function AdminReferralsPage() {
  const { admin } = useAdminAuth();
  const { loading, users, referrals, settings, stats } = useAdminData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [rewardsEnabled, setRewardsEnabled] = useState(settings.referralRewardsEnabled);
  const [signupBonus, setSignupBonus] = useState(String(settings.referralSignupBonus));
  const [commissionPct, setCommissionPct] = useState(String(settings.referralCommissionPercent));
  const [minAdsRequired, setMinAdsRequired] = useState(String(settings.referralMinAdsRequired ?? 3));
  const [requireVerifiedEmail, setRequireVerifiedEmail] = useState(
    Boolean(settings.referralRequireVerifiedEmail)
  );
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setRewardsEnabled(settings.referralRewardsEnabled);
    setSignupBonus(String(settings.referralSignupBonus));
    setCommissionPct(String(settings.referralCommissionPercent));
    setMinAdsRequired(String(settings.referralMinAdsRequired ?? 3));
    setRequireVerifiedEmail(Boolean(settings.referralRequireVerifiedEmail));
  }, [
    settings.referralRewardsEnabled,
    settings.referralSignupBonus,
    settings.referralCommissionPercent,
    settings.referralMinAdsRequired,
    settings.referralRequireVerifiedEmail,
  ]);

  const userById = useMemo(() => {
    const map: Record<string, { name: string; referralCode: string }> = {};
    users.forEach((u) => {
      map[u.id] = { name: u.name, referralCode: u.referralCode };
    });
    return map;
  }, [users]);

  const topReferrers = useMemo(
    () =>
      [...users]
        .sort((a, b) => b.totalReferrals - a.totalReferrals)
        .slice(0, 4),
    [users]
  );

  const filteredLogs = referrals.filter((r) => {
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const referrerInfo = r.referrerId ? userById[r.referrerId] : undefined;
    const matchSearch =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.phoneMasked.toLowerCase().includes(q) ||
      (r.referrerCode ?? referrerInfo?.referralCode ?? '').toLowerCase().includes(q) ||
      (r.referrerName ?? referrerInfo?.name ?? '').toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const handleSaveReferralConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admin) return;
    setSavingConfig(true);
    try {
      const nextBonus = Math.max(0, Number(signupBonus) || 0);
      const nextPct = Math.max(0, Math.min(100, Number(commissionPct) || 0));
      const nextMinAds = Math.max(0, Math.min(1000, Math.floor(Number(minAdsRequired) || 0)));
      await adminService.savePlatformSettings(
        { uid: admin.uid, email: admin.email },
        {
          ...settings,
          referralRewardsEnabled: rewardsEnabled,
          referralSignupBonus: nextBonus,
          referralCommissionPercent: nextPct,
          referralMinAdsRequired: nextMinAds,
          referralRequireVerifiedEmail: requireVerifiedEmail,
        },
        `রেফারেল কনফিগ আপডেট (চালু: ${rewardsEnabled ? 'হ্যাঁ' : 'না'}, বোনাস: ৳${nextBonus}, কমিশন: ${nextPct}%, ন্যূনতম বিজ্ঞাপন: ${nextMinAds}, ভেরিফায়েড ইমেইল: ${requireVerifiedEmail ? 'হ্যাঁ' : 'না'})`
      );
      showToast({
        title: 'রেফারেল পুরস্কার কনফিগারেশন সংরক্ষিত হয়েছে',
        description: rewardsEnabled
          ? `সক্রিয়: ৳${nextBonus} বোনাস · ${nextPct}% কমিশন · ন্যূনতম ${nextMinAds}টি যাচাইকৃত বিজ্ঞাপন।`
          : 'রেফারেল পুরস্কার সাময়িকভাবে বন্ধ করা হয়েছে।',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'রেফারেল সেটিংস সংরক্ষণ ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'অ্যাডমিন অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminMetricCard
          label="মোট রেফারেল"
          value={Math.max(
            referrals.length,
            users.reduce((s, u) => s + u.totalReferrals, 0)
          ).toLocaleString('en-US')}
          deltaText={`Firestore-এ ${referrals.length}টি রেফারেল রেকর্ড`}
          icon={<Users className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট রেফারেল পুরস্কার"
          value={formatTaka(stats.totalReferralRewards)}
          deltaText={settings.referralRewardsEnabled ? 'পুরস্কার সক্রিয় আছে' : 'পুরস্কার বর্তমানে বন্ধ'}
          icon={<Award className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="পুরস্কারের হার"
          value={`${formatTaka(settings.referralSignupBonus, false)} · ${settings.referralCommissionPercent}%`}
          deltaText="সাইনআপ বোনাস · অ্যাক্টিভিটি কমিশন"
          icon={<Share2 className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
      </section>

      {/* Referral Reward Configuration Panel */}
      <form
        onSubmit={handleSaveReferralConfig}
        className="bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1D1219]">রেফারেল পুরস্কার নিয়ন্ত্রণ</h2>
            <p className="text-xs text-[#7D6874]">
              সাইনআপ বোনাস, কমিশনের হার এবং যোগ্যতার শর্তাবলি এখান থেকে নির্ধারণ করুন
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#523E49]">
              {rewardsEnabled ? 'রেফারেল পুরস্কার চালু' : 'রেফারেল পুরস্কার বন্ধ'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={rewardsEnabled}
              onClick={() => setRewardsEnabled((prev) => !prev)}
              className={cn(
                'relative w-12 h-7 rounded-full transition-colors shrink-0',
                rewardsEnabled ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
              )}
            >
              <span
                className={cn(
                  'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                  rewardsEnabled && 'translate-x-5'
                )}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="space-y-1">
            <label htmlFor="ref-bonus-input" className="block text-xs font-semibold text-[#523E49]">
              রেফারেল সাইনআপ বোনাস (৳)
            </label>
            <input
              id="ref-bonus-input"
              type="number"
              min="0"
              value={signupBonus}
              onChange={(e) => setSignupBonus(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ref-pct-input" className="block text-xs font-semibold text-[#523E49]">
              অ্যাক্টিভিটি কমিশন (%)
            </label>
            <input
              id="ref-pct-input"
              type="number"
              min="0"
              max="100"
              value={commissionPct}
              onChange={(e) => setCommissionPct(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ref-min-ads-input" className="block text-xs font-semibold text-[#523E49]">
              যোগ্যতা: ন্যূনতম যাচাইকৃত বিজ্ঞাপন
            </label>
            <input
              id="ref-min-ads-input"
              type="number"
              min="0"
              max="1000"
              value={minAdsRequired}
              onChange={(e) => setMinAdsRequired(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
            />
          </div>
          <div className="flex items-center justify-between gap-2 bg-[#FDF9FB] border border-[#EAD0DE] rounded-xl h-11 px-3.5">
            <span className="text-xs font-semibold text-[#523E49]">ভেরিফায়েড ইমেইল আবশ্যক</span>
            <button
              type="button"
              role="switch"
              aria-checked={requireVerifiedEmail}
              onClick={() => setRequireVerifiedEmail((prev) => !prev)}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors shrink-0',
                requireVerifiedEmail ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                  requireVerifiedEmail && 'translate-x-5'
                )}
              />
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingConfig}
            className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl brand-gradient hover:brightness-105 text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
          >
            {savingConfig ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>রেফারেল কনফিগ সংরক্ষণ করুন</span>
          </button>
        </div>
      </form>

      {/* Top Referrers */}
      <section className="bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-3.5">
        <h2 className="text-base font-bold text-[#1D1219]">শীর্ষ রেফারার ও সক্রিয় রেফারেল কোড</h2>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-[#FDF7FA] animate-pulse" />
            ))}
          </div>
        ) : topReferrers.length === 0 ? (
          <p className="text-xs text-[#7D6874] py-4">
            নতুন ব্যবহারকারী নিবন্ধন করলে তাদের রেফারেল কোড এখানে দেখা যাবে।
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {topReferrers.map((user, idx) => (
              <div
                key={user.id}
                className="border border-[#F3DCE8] rounded-2xl p-4 bg-[#FDF9FB] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#E60073] font-mono">
                    #{idx + 1} · {user.referralCode}
                  </p>
                  <p className="text-sm font-bold text-[#1D1219] truncate mt-0.5">{user.name}</p>
                  <p className="text-xs text-[#7D6874] truncate">{user.email}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-extrabold text-[#1D1219] tabular-nums">
                    {user.totalReferrals}
                  </p>
                  <p className="text-[11px] text-[#7D6874]">আমন্ত্রণ</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="আমন্ত্রিত সদস্য, রেফারারের নাম, রেফারেল কোড বা ফোন খুঁজুন..."
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'active', label: 'সক্রিয়' },
          { value: 'pending', label: 'অপেক্ষমাণ' },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filteredLogs.length === 0 ? (
        <EmptyState
          title="কোনো রেফারেল রেকর্ড পাওয়া যায়নি"
          description={
            referrals.length === 0
              ? 'রেফারেল কোড ব্যবহার করে নতুন সদস্য যোগ দিলে তা স্বয়ংক্রিয়ভাবে এখানে দেখা যাবে।'
              : 'সার্চ মুছে অথবা স্ট্যাটাস ফিল্টার পরিবর্তন করে চেষ্টা করুন।'
          }
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">রেফারেল আইডি</th>
                  <th className="py-3 px-4">রেফারার ও কোড</th>
                  <th className="py-3 px-4">আমন্ত্রিত সদস্য</th>
                  <th className="py-3 px-4">যোগদানের তারিখ</th>
                  <th className="py-3 px-4 text-right">সম্পন্ন বিজ্ঞাপন</th>
                  <th className="py-3 px-4 text-right">পুরস্কার</th>
                  <th className="py-3 px-5 text-right">স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filteredLogs.map((row) => {
                  const refOwner = row.referrerId ? userById[row.referrerId] : undefined;
                  return (
                    <tr key={row.id} className="hover:bg-[#FFF9FC]">
                      <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#1D1219]">
                        {row.id.slice(0, 12)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#1D1219]">
                          {row.referrerName || refOwner?.name || row.referrerId || '—'}
                        </p>
                        <p className="text-xs font-mono text-[#E60073]">
                          {row.referrerCode || refOwner?.referralCode || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#1D1219]">{row.name}</p>
                        <p className="text-xs font-mono text-[#7D6874]">{row.phoneMasked}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#665560] tabular-nums">
                        {row.joinedDate}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#523E49]">
                        {row.adsCompleted} / {row.requiredAds ?? settings.referralMinAdsRequired}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums text-emerald-700">
                        {formatTaka(row.commissionEarned)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <StatusLabel status={row.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
