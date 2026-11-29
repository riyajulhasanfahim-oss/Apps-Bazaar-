import { useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Share2,
  Users,
} from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusLabel } from '../../components/common/StatusLabel';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { functionsService } from '../../services/functionsService';
import { formatTaka } from '../../utils/format';

export function ReferralPage() {
  const { profile, wallet, referrals, platformSettings, isLiveFirestore } = useAppState();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);
  const [search, setSearch] = useState('');
  const [applyCode, setApplyCode] = useState('');
  const [applying, setApplying] = useState(false);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  const shareUrl = `${window.location.origin}/register?ref=${profile.referralCode}`;

  const handleCopy = async (text: string, field: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      showToast({
        title: field === 'code' ? 'রেফারেল কোড কপি হয়েছে' : 'রেফারেল লিংক কপি হয়েছে',
        variant: 'success',
      });
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      showToast({
        title: 'কপি করা যায়নি, ম্যানুয়ালি সিলেক্ট করুন',
        variant: 'warning',
      });
    }
  };

  const handleApplyReferralCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = applyCode.trim().toUpperCase();
    if (!cleaned || cleaned.length < 4) {
      showToast({ title: 'সঠিক রেফারেল কোড লিখুন', variant: 'warning' });
      return;
    }
    if (cleaned === profile.referralCode.toUpperCase()) {
      showToast({ title: 'নিজের রেফারেল কোড নিজে ব্যবহার করা যাবে না', variant: 'error' });
      return;
    }
    if (!isAuthenticated) {
      showToast({ title: 'প্রথমে লগইন করুন', variant: 'info' });
      return;
    }
    setApplying(true);
    try {
      const res = await functionsService.registerReferralAttribution({ referralCode: cleaned });
      showToast({
        title: 'রেফারেল কোড যুক্ত হয়েছে',
        description: res.message,
        variant: 'success',
      });
      setApplyCode('');
    } catch (err) {
      showToast({
        title: 'রেফারেল কোড যুক্ত করা যায়নি',
        description: err instanceof Error ? err.message : 'কোডটি যাচাই করুন।',
        variant: 'warning',
      });
    } finally {
      setApplying(false);
    }
  };

  const handleCheckEligibility = async () => {
    if (!isAuthenticated) return;
    setCheckingEligibility(true);
    try {
      const res = await functionsService.evaluateReferralReward();
      showToast({
        title: res.data?.qualifiedNow ? 'রেফারেল বোনাস ক্রেডিট হয়েছে!' : 'স্ট্যাটাস আপডেট হয়েছে',
        description: res.message,
        variant: res.data?.qualifiedNow ? 'success' : 'info',
      });
    } catch (err) {
      showToast({
        title: 'যোগ্যতা যাচাই সম্পন্ন হয়নি',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'warning',
      });
    } finally {
      setCheckingEligibility(false);
    }
  };

  const filteredReferrals = referrals.filter(
    (item) =>
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.phoneMasked.includes(search)
  );

  const totalInvitedCount = Math.max(wallet.totalReferrals, referrals.length);
  const successfulReferralsCount = referrals.filter((r) => r.status === 'active').length;
  const referralCommissionSum = referrals.reduce((sum, r) => sum + r.commissionEarned, 0);
  const totalReferralEarnings = Math.max(wallet.referralEarnings ?? 0, referralCommissionSum);

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="আমার রেফারেল"
        subtitle="বন্ধুদের আমন্ত্রণ জানান এবং যোগ্য রেফারেল থেকে আয় করুন"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Referral Code & Share Card */}
        <section className="bg-white border border-[#F3D8E6] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <p className="text-xs font-semibold text-[#E60073]">রেফারেল প্রোগ্রাম</p>
              <h2 className="text-xl font-extrabold text-[#1D1219] mt-1">
                প্রতি সফল রেফারেলে {formatTaka(platformSettings.referralSignupBonus, false)} বোনাস
              </h2>
              <p className="text-xs sm:text-sm text-[#665560] mt-1.5 leading-relaxed">
                আপনার আমন্ত্রিত বন্ধুদের যাচাইকৃত আয়ের উপর অতিরিক্ত{' '}
                {platformSettings.referralCommissionPercent}% কমিশন সুবিধা।
              </p>

              {/* Active Eligibility Rule Info */}
              <div className="mt-3 flex items-start gap-2 bg-[#FFF5FA] border border-[#F4D0E2] rounded-xl px-3 py-2 text-xs text-[#5E4A56]">
                <Info className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
                <span>
                  {!platformSettings.referralRewardsEnabled ? (
                    'রেফারেল রিওয়ার্ড বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রয়েছে।'
                  ) : (
                    <>
                      যোগ্যতার শর্ত: আমন্ত্রিত বন্ধুকে কমপক্ষে{' '}
                      <strong>{platformSettings.referralMinAdsRequired}টি যাচাইকৃত বিজ্ঞাপন</strong>{' '}
                      সম্পন্ন করতে হবে
                      {platformSettings.referralRequireVerifiedEmail
                        ? ' এবং ইমেইল ভেরিফাই করতে হবে।'
                        : '।'}
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="bg-[#FFF5FA] border border-[#F4CDE1] rounded-2xl p-4 space-y-3">
              <div>
                <p className="text-xs font-medium text-[#665560]">আপনার ইউনিক রেফারেল কোড</p>
                <div className="mt-1.5 flex items-center justify-between gap-2 bg-white border border-[#ECC5D9] rounded-xl px-3.5 py-2">
                  <span className="font-mono font-bold text-base tracking-wider text-[#1D1219]">
                    {profile.referralCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(profile.referralCode, 'code')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFEBF4] text-[#E60073] text-xs font-bold hover:bg-[#FFD8EC] transition-colors whitespace-nowrap"
                  >
                    {copiedField === 'code' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedField === 'code' ? 'কপি হয়েছে' : 'কপি'}</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[#665560] mb-1">রেফারেল ইনভাইট লিংক</p>
                <p className="text-[11px] font-mono text-[#523E49] bg-white border border-[#ECC5D9] rounded-lg px-2.5 py-1.5 truncate">
                  {shareUrl}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(shareUrl, 'link')}
                className="w-full min-h-[44px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>
                  {copiedField === 'link' ? 'ইনভাইট লিংক কপি হয়েছে' : 'ইনভাইট লিংক কপি করুন'}
                </span>
              </button>
            </div>
          </div>

          {/* 3-stat strip */}
          <div className="grid grid-cols-3 divide-x divide-[#F3C5DC] bg-[#FFEBF4] rounded-2xl py-3.5 px-2 text-center">
            <div>
              <p className="text-xs text-[#5E4A56]">মোট আমন্ত্রিত</p>
              <p className="text-lg font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                {totalInvitedCount} জন
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5E4A56]">সফল রেফারেল</p>
              <p className="text-lg font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                {successfulReferralsCount} জন
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5E4A56]">রেফারেল আয়</p>
              <p className="text-lg font-extrabold text-[#15803D] tabular-nums mt-0.5">
                {formatTaka(totalReferralEarnings)}
              </p>
            </div>
          </div>
        </section>

        {/* One-time Apply Referral Code (for live signed-in users without referrer yet) */}
        {isLiveFirestore && !profile.referredBy && (
          <form
            onSubmit={handleApplyReferralCode}
            className="bg-white border border-[#F3D8E6] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1 space-y-1">
              <label
                htmlFor="apply-ref-code"
                className="text-xs font-bold text-[#1D1219] flex items-center gap-1.5"
              >
                <Gift className="w-4 h-4 text-[#E60073]" />
                <span>বন্ধুর রেফারেল কোড যুক্ত করুন (একবার মাত্র)</span>
              </label>
              <input
                id="apply-ref-code"
                type="text"
                value={applyCode}
                onChange={(e) => setApplyCode(e.target.value)}
                placeholder="যেমন: AVE2026RAFI"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono uppercase focus:outline-none focus:border-[#E60073] focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={applying}
              className="min-h-[44px] px-5 rounded-xl brand-gradient hover:brightness-105 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>কোড যাচাই ও যুক্ত করুন</span>
            </button>
          </form>
        )}

        {isLiveFirestore && profile.referredBy && (
          <div className="bg-white border border-[#F3D8E6] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#5E4A56]">
              যুক্তকৃত রেফারেল কোড:{' '}
              <strong className="font-mono text-[#E60073]">{profile.referredBy}</strong>
            </span>
            <button
              type="button"
              disabled={checkingEligibility}
              onClick={handleCheckEligibility}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAD0DE] text-[#523E49] hover:border-[#E60073] hover:text-[#E60073] font-semibold disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingEligibility ? 'animate-spin' : ''}`} />
              <span>যোগ্যতা যাচাই করুন</span>
            </button>
          </div>
        )}

        {/* Invited Friends List */}
        <section className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#E60073]" />
              <span>রেফারেল ইতিহাস</span>
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#8C7583] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম বা নম্বর খুঁজুন..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#EAD0DE] bg-white text-sm focus:outline-none focus:border-[#E60073]"
              />
            </div>
          </div>

          {filteredReferrals.length === 0 ? (
            <EmptyState
              title="কোনো রেফারেল পাওয়া যায়নি"
              description="আপনার ইউনিক লিংক শেয়ার করে বন্ধুদের আমন্ত্রণ জানান।"
            />
          ) : (
            <div className="space-y-2.5">
              {filteredReferrals.map((member) => {
                const reqAds = member.requiredAds ?? platformSettings.referralMinAdsRequired;
                return (
                  <div
                    key={member.id}
                    className="bg-white border border-[#F3D8E6] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1D1219] truncate">{member.name}</p>
                      <p className="text-xs text-[#7A6873] mt-0.5 tabular-nums">
                        {member.phoneMasked} · {member.joinedDate} · বিজ্ঞাপন{' '}
                        {member.adsCompleted}/{reqAds}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#15803D] tabular-nums">
                        +{formatTaka(member.commissionEarned)}
                      </p>
                      <StatusLabel
                        status={member.status}
                        label={member.status === 'active' ? 'সফল' : 'অপেক্ষমাণ'}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
