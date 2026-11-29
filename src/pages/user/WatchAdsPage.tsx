import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Hourglass,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { StatusLabel } from '../../components/common/StatusLabel';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { functionsService, type StartAdSessionData } from '../../services/functionsService';
import type { AdCampaign, AdProvider } from '../../types';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

const CATEGORIES = [
  { id: 'all', label: 'সব বিজ্ঞাপন' },
  { id: 'video', label: 'ভিডিও' },
  { id: 'brand', label: 'ব্র্যান্ড' },
  { id: 'app', label: 'অ্যাপ প্রমো' },
  { id: 'promo', label: 'অফার' },
];

const PROVIDER_LABELS: Record<AdProvider, string> = {
  google_admob: 'Google AdMob SSV',
  unity_ads: 'Unity Ads SSV',
  applovin: 'AppLovin MAX SSV',
  custom_ssv: 'Verified Ad Network SSV',
};

export function WatchAdsPage() {
  const { ads, adSessions, adCompletions, activities, profile, wallet, platformSettings, isLiveFirestore } =
    useAppState();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [sectionTab, setSectionTab] = useState<'available' | 'pending' | 'completed'>('available');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [activeAd, setActiveAd] = useState<AdCampaign | null>(null);
  const [activeSession, setActiveSession] = useState<StartAdSessionData | null>(null);
  const [startingAdId, setStartingAdId] = useState<string | null>(null);
  const [verifyingSessionId, setVerifyingSessionId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerComplete, setTimerComplete] = useState(false);

  const activeAds = useMemo(
    () =>
      ads.filter(
        (ad) =>
          ad.status === 'active' &&
          (selectedCategory === 'all' || ad.category === selectedCategory)
      ),
    [ads, selectedCategory]
  );

  const pendingSessions = useMemo(
    () => adSessions.filter((s) => s.status === 'pending'),
    [adSessions]
  );

  const totalAdEarnings = useMemo(() => {
    if (!isLiveFirestore) {
      return activities
        .filter((a) => a.category === 'ad_view' && a.isCredit && a.status === 'completed')
        .reduce((sum, a) => sum + a.amount, 0);
    }
    const fromCompletions = adCompletions.reduce((sum, c) => sum + c.rewardCredited, 0);
    const fromTx = activities
      .filter((a) => a.category === 'ad_view' && a.isCredit && a.status === 'completed')
      .reduce((sum, a) => sum + a.amount, 0);
    return Math.max(wallet.adEarnings ?? 0, fromCompletions, fromTx);
  }, [isLiveFirestore, wallet.adEarnings, adCompletions, activities]);

  useEffect(() => {
    if (!activeAd || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerComplete(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeAd, secondsLeft]);

  const handleWatchNow = async (ad: AdCampaign) => {
    if (!isAuthenticated) {
      showToast({
        title: 'বিজ্ঞাপন দেখে আয় করতে লগইন করুন',
        description: 'সার্ভার-ভেরিফায়েড অ্যাড সেশন শুরু করতে আপনার অ্যাকাউন্টে সাইন ইন প্রয়োজন।',
        variant: 'warning',
      });
      return;
    }

    if (platformSettings.maintenanceMode) {
      showToast({
        title: 'প্ল্যাটফর্ম মেইনটেন্যান্স মোডে আছে',
        description: 'এই মুহূর্তে নতুন বিজ্ঞাপন সেশন চালু করা যাবে না।',
        variant: 'warning',
      });
      return;
    }

    setStartingAdId(ad.id);
    try {
      const res = await functionsService.startAdSession(ad.id);
      const sessionData: StartAdSessionData = res.data ?? {
        sessionId: '',
        nonce: '',
        requiredDurationSec: ad.durationSec,
        provider: ad.adProvider || 'google_admob',
        adUnitId: ad.adUnitId || '',
      };
      setActiveAd(ad);
      setActiveSession(sessionData);
      setSecondsLeft(sessionData.requiredDurationSec);
      setTimerComplete(false);
    } catch (err) {
      showToast({
        title: 'বিজ্ঞাপন সেশন শুরু করা যায়নি',
        description:
          err instanceof Error
            ? err.message
            : 'সার্ভার সেশন তৈরির জন্য Firebase Cloud Functions ডিপ্লয় করা থাকতে হবে।',
        variant: 'error',
      });
    } finally {
      setStartingAdId(null);
    }
  };

  const handleClosePlayer = () => {
    setActiveAd(null);
    setActiveSession(null);
    setSecondsLeft(0);
    setTimerComplete(false);
  };

  const handleCheckSsvStatus = async (sessionId: string) => {
    if (!sessionId) return;
    setVerifyingSessionId(sessionId);
    try {
      const res = await functionsService.verifyAdSession({ sessionId });
      showToast({
        title: 'প্রোভাইডার SSV ভেরিফিকেশন সম্পন্ন',
        description: res.message,
        variant: 'success',
      });
      if (activeSession?.sessionId === sessionId) {
        handleClosePlayer();
      }
    } catch (err) {
      showToast({
        title: 'প্রোভাইডার SSV ভেরিফিকেশন অপেক্ষমাণ',
        description:
          err instanceof Error
            ? err.message
            : 'শুধুমাত্র কাউন্টডাউন শেষ হলে রিওয়ার্ড দেওয়া হয় না। রিওয়ার্ডেড অ্যাড প্রোভাইডার কলব্যাকের পর ব্যালেন্স যুক্ত হবে।',
        variant: 'info',
      });
    } finally {
      setVerifyingSessionId(null);
    }
  };

  const dailyLimit = Math.max(1, platformSettings.dailyAdLimitPerUser || profile.dailyAdsLimit || 30);
  const progressPercent = Math.min(100, Math.round((profile.dailyAdsWatched / dailyLimit) * 100));
  const totalDuration = activeSession?.requiredDurationSec || activeAd?.durationSec || 30;

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="ভিডিও দেখুন এবং আয় করুন"
        subtitle="রিওয়ার্ডেড অ্যাড প্রোভাইডার SSV ভেরিফায়েড বিজ্ঞাপন সিস্টেম"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Daily Ad Limit & Total Ad Earnings Summary */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <p className="text-xs font-medium text-[#665560]">আজকের দৈনিক সীমা</p>
              <p className="text-xl font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                {profile.dailyAdsWatched} / {dailyLimit} টি
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#665560]">মোট বিজ্ঞাপন আয়</p>
              <p className="text-xl font-extrabold text-[#15803D] tabular-nums mt-0.5 flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#E60073]" />
                {formatTaka(totalAdEarnings)}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium text-[#665560]">সম্পন্ন / পেন্ডিং</p>
              <p className="text-base font-bold text-[#E60073] tabular-nums mt-1">
                {adCompletions.length} সম্পন্ন · {pendingSessions.length} পেন্ডিং
              </p>
            </div>
          </div>

          <div className="h-2.5 rounded-full bg-[#FFEBF4] overflow-hidden">
            <div
              className="h-full rounded-full brand-gradient transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E5966]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#E60073] shrink-0" />
              <span>
                রিওয়ার্ড কেবল রিওয়ার্ডেড অ্যাড প্রোভাইডারের সার্ভার-সাইড ভেরিফিকেশন (SSV) সম্পন্ন হলেই Cloud Functions দ্বারা যুক্ত হয়।
              </span>
            </span>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="font-bold text-[#E60073] hover:underline whitespace-nowrap"
              >
                লগইন করুন →
              </Link>
            )}
          </div>
        </section>

        {/* Section Tabs: Available / Pending / Completed */}
        <div className="flex items-center gap-1.5 p-1 bg-white border border-[#F3D8E6] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setSectionTab('available')}
            className={cn(
              'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0',
              sectionTab === 'available'
                ? 'bg-[#E60073] text-white'
                : 'text-[#5C4854] hover:text-[#1D1219]'
            )}
          >
            উপলব্ধ বিজ্ঞাপন ({activeAds.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('pending')}
            className={cn(
              'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0',
              sectionTab === 'pending'
                ? 'bg-[#E60073] text-white'
                : 'text-[#5C4854] hover:text-[#1D1219]'
            )}
          >
            পেন্ডিং বিজ্ঞাপন ({pendingSessions.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('completed')}
            className={cn(
              'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0',
              sectionTab === 'completed'
                ? 'bg-[#E60073] text-white'
                : 'text-[#5C4854] hover:text-[#1D1219]'
            )}
          >
            সম্পন্ন বিজ্ঞাপন ({adCompletions.length})
          </button>
        </div>

        {sectionTab === 'available' && (
          <>
            {/* Category Filter Bar */}
            <div className="flex items-center gap-1.5 p-1 bg-[#FFEBF4] rounded-xl overflow-x-auto">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0',
                    selectedCategory === cat.id
                      ? 'bg-[#E60073] text-white shadow-xs'
                      : 'text-[#5C4854] hover:text-[#1D1219]'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {activeAds.length === 0 ? (
              <EmptyState
                title="কোনো সক্রিয় বিজ্ঞাপন পাওয়া যায়নি"
                description={
                  isLiveFirestore
                    ? 'অ্যাডমিন প্যানেল থেকে বিজ্ঞাপন যুক্ত করলে এখানে প্রদর্শিত হবে।'
                    : 'অন্য ক্যাটাগরি নির্বাচন করে সক্রিয় বিজ্ঞাপন ক্যাম্পেইন দেখুন।'
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeAds.map((ad) => {
                  const providerLabel =
                    PROVIDER_LABELS[ad.adProvider || 'google_admob'] || 'Rewarded Ad SSV';
                  const hasPending = pendingSessions.some((s) => s.adId === ad.id);
                  const isStarting = startingAdId === ad.id;

                  return (
                    <article
                      key={ad.id}
                      className="bg-white border border-[#F3D8E6] rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#F0A9CE] transition-colors"
                    >
                      {/* Ad Image Banner */}
                      {ad.imageUrl && (
                        <div className="relative h-36 w-full bg-[#FDF4F8] border-b border-[#F8E4EF] overflow-hidden">
                          <img
                            src={ad.imageUrl}
                            alt={ad.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#7A6873]">
                            <span className="font-semibold text-[#523E49] truncate">
                              {ad.advertiser} · {providerLabel}
                            </span>
                            <span className="tabular-nums shrink-0">
                              দৈনিক সীমা {ad.dailyLimit ?? ad.dailyRemaining} বার
                            </span>
                          </div>

                          <div className="flex items-start gap-3.5">
                            {!ad.imageUrl && (
                              <div
                                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-xs"
                                style={{ backgroundColor: ad.accentColor || '#E60073' }}
                              >
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <h2 className="text-base font-bold text-[#1D1219] leading-snug">
                                {ad.title}
                              </h2>
                              <p className="text-xs text-[#665560] mt-1 leading-relaxed">
                                {ad.description}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#F8E4EF] flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 text-xs text-[#665560] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#E60073]" />
                              {ad.durationSec} সেকেন্ড
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#15803D] text-sm">
                              +{formatTaka(ad.reward)}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={isStarting}
                            onClick={() => handleWatchNow(ad)}
                            className="brand-gradient hover:brightness-105 active:scale-[0.98] transition-all text-white text-xs sm:text-sm font-semibold px-4 min-h-[40px] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                          >
                            {isStarting ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                            <span>{hasPending ? 'সেশন দেখুন' : 'এখন দেখুন'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {sectionTab === 'pending' && (
          <section className="space-y-3">
            {pendingSessions.length === 0 ? (
              <EmptyState
                title="কোনো পেন্ডিং বিজ্ঞাপন সেশন নেই"
                description="রিওয়ার্ডেড অ্যাড সেশন চালু করলে প্রোভাইডার SSV ভেরিফিকেশন সম্পন্ন না হওয়া পর্যন্ত এখানে পেন্ডিং হিসেবে দেখাবে।"
              />
            ) : (
              pendingSessions.map((session) => (
                <div
                  key={session.id}
                  className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                      <Hourglass className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1D1219] truncate">{session.adTitle}</p>
                      <p className="text-xs text-[#6E5966] mt-0.5">
                        সেশন: <span className="font-mono">{session.id.slice(0, 12)}</span> ·{' '}
                        {PROVIDER_LABELS[session.provider] || session.provider} · {session.startedAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-[#15803D] tabular-nums">
                        +{formatTaka(session.reward)}
                      </p>
                      <StatusLabel status="pending" />
                    </div>
                    <button
                      type="button"
                      disabled={verifyingSessionId === session.id}
                      onClick={() => handleCheckSsvStatus(session.id)}
                      className="px-3.5 min-h-[38px] rounded-xl border border-[#EAD0DE] hover:border-[#E60073] text-xs font-semibold text-[#54414C] hover:text-[#E60073] inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {verifyingSessionId === session.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>স্ট্যাটাস যাচাই</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {sectionTab === 'completed' && (
          <section className="space-y-3">
            {adCompletions.length === 0 ? (
              <EmptyState
                title="এখনো কোনো সম্পন্ন বিজ্ঞাপন নেই"
                description="রিওয়ার্ডেড অ্যাড প্রোভাইডার SSV দ্বারা যাচাইকৃত বিজ্ঞাপনগুলো এখানে প্রদর্শিত হবে।"
              />
            ) : (
              adCompletions.map((comp) => (
                <div
                  key={comp.id}
                  className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1D1219] truncate">
                        {comp.adTitle || `বিজ্ঞাপন (${comp.adId})`}
                      </p>
                      <p className="text-xs text-[#6E5966] mt-0.5">
                        {comp.completedAt}
                        {comp.providerTransactionId
                          ? ` · SSV Ref: ${comp.providerTransactionId.slice(0, 14)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-[#15803D] tabular-nums">
                      +{formatTaka(comp.rewardCredited)}
                    </p>
                    <StatusLabel status="completed" />
                  </div>
                </div>
              ))
            )}
          </section>
        )}
      </div>

      {/* Verified Ad Session Countdown Modal */}
      <Modal
        open={Boolean(activeAd && activeSession)}
        onClose={handleClosePlayer}
        title={activeAd?.title ?? ''}
        subtitle={
          activeAd
            ? `${activeAd.advertiser} · রিওয়ার্ড ${formatTaka(activeAd.reward)} · SSV ভেরিফায়েড`
            : ''
        }
      >
        {activeAd && activeSession && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-[#1D1219] text-white aspect-video flex flex-col items-center justify-center p-6 text-center">
              {activeAd.imageUrl && (
                <img
                  src={activeAd.imageUrl}
                  alt={activeAd.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center mb-3 shadow-lg"
                  style={{ backgroundColor: activeAd.accentColor || '#E60073' }}
                >
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
                <p className="text-base font-bold">{activeAd.title}</p>
                <p className="text-xs text-white/85 mt-1 tabular-nums">
                  {timerComplete
                    ? 'দেখার সময় সম্পন্ন — প্রোভাইডার SSV ভেরিফিকেশনের অপেক্ষায়'
                    : `বিজ্ঞাপন সেশন চলছে: ${secondsLeft} সেকেন্ড বাকি`}
                </p>
              </div>

              <div className="absolute bottom-3 left-4 right-4 h-1.5 bg-white/25 rounded-full overflow-hidden z-10">
                <div
                  className="h-full bg-[#FF2C91] transition-all duration-500"
                  style={{
                    width: `${
                      timerComplete
                        ? 100
                        : Math.min(100, ((totalDuration - secondsLeft) / totalDuration) * 100)
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="bg-[#FFF5FA] border border-[#F5D3E4] rounded-xl p-3.5 space-y-1.5 text-xs text-[#5E4A56]">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
                <span>
                  নিরাপত্তা নীতি: শুধুমাত্র কাউন্টডাউন শেষ হলে ব্যালেন্স যুক্ত হয় না।{' '}
                  <strong>{PROVIDER_LABELS[activeSession.provider]}</strong> থেকে সার্ভার-সাইড
                  ভেরিফিকেশন (SSV) কলব্যাক যাচাই হওয়ার পর Cloud Function স্বয়ংক্রিয়ভাবে রিওয়ার্ড
                  ক্রেডিট করবে।
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#7A6873] pl-6">
                Session ID: {activeSession.sessionId || '—'}
                {activeSession.adUnitId ? ` · Unit: ${activeSession.adUnitId}` : ''}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClosePlayer}
                className="px-4 min-h-[42px] rounded-xl border border-[#EAD0DE] text-sm font-semibold text-[#55444E] hover:bg-[#FFF5FA]"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                disabled={!timerComplete || verifyingSessionId === activeSession.sessionId}
                onClick={() => handleCheckSsvStatus(activeSession.sessionId)}
                className="px-5 min-h-[42px] rounded-xl brand-gradient text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {verifyingSessionId === activeSession.sessionId && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>
                  {timerComplete ? 'SSV ভেরিফিকেশন যাচাই করুন' : `${secondsLeft}s অপেক্ষা করুন`}
                </span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
