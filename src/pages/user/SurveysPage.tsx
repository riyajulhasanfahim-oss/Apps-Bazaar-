import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  HelpCircle,
  Hourglass,
  Loader2,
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
import { functionsService } from '../../services/functionsService';
import type { SurveyItem } from '../../types';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

const SURVEY_TABS = [
  { id: 'all', label: 'সব সার্ভে' },
  { id: 'finance', label: 'ফিন্যান্স' },
  { id: 'consumer', label: 'শপিং' },
  { id: 'tech', label: 'প্রযুক্তি' },
  { id: 'lifestyle', label: 'লাইফস্টাইল' },
];

function buildSafeSurveyLaunchUrl(rawUrl: string, uid: string, surveyId: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return '';
    parsed.searchParams.set('user_id', uid);
    parsed.searchParams.set('survey_id', surveyId);
    parsed.searchParams.set('subid', `${uid}_${surveyId}`);
    return parsed.toString();
  } catch {
    return '';
  }
}

export function SurveysPage() {
  const { surveys, surveyCompletions, activities, wallet, platformSettings, isLiveFirestore } =
    useAppState();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [sectionTab, setSectionTab] = useState<'available' | 'pending' | 'completed'>('available');
  const [category, setCategory] = useState('all');
  const [selectedSurvey, setSelectedSurvey] = useState<SurveyItem | null>(null);
  const [startingSurveyId, setStartingSurveyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const completedMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    surveyCompletions
      .filter((c) => c.status === 'completed')
      .forEach((c) => {
        map[c.surveyId] = true;
      });
    return map;
  }, [surveyCompletions]);

  const pendingSurveys = useMemo(
    () => surveyCompletions.filter((c) => c.status === 'pending'),
    [surveyCompletions]
  );

  const completedSurveys = useMemo(
    () => surveyCompletions.filter((c) => c.status === 'completed'),
    [surveyCompletions]
  );

  const surveyEarnings = useMemo(() => {
    if (!isLiveFirestore) {
      return activities
        .filter((a) => a.category === 'survey' && a.isCredit && a.status === 'completed')
        .reduce((sum, a) => sum + a.amount, 0);
    }
    const fromCompletions = completedSurveys.reduce((sum, c) => sum + c.rewardCredited, 0);
    const fromTx = activities
      .filter((a) => a.category === 'survey' && a.isCredit && a.status === 'completed')
      .reduce((sum, a) => sum + a.amount, 0);
    return Math.max(wallet.surveyEarnings ?? 0, fromCompletions, fromTx);
  }, [isLiveFirestore, wallet.surveyEarnings, completedSurveys, activities]);

  const visibleSurveys = useMemo(
    () =>
      surveys.filter(
        (item) => item.status === 'active' && (category === 'all' || item.category === category)
      ),
    [surveys, category]
  );

  const handleStartSurvey = async (survey: SurveyItem) => {
    if (!isAuthenticated) {
      showToast({
        title: 'সার্ভে শুরু করতে লগইন করুন',
        description: 'সার্ভে সেশন ট্র্যাকিং ও রিওয়ার্ড ভেরিফিকেশনের জন্য সাইন ইন করুন।',
        variant: 'warning',
      });
      return;
    }

    if (completedMap[survey.id]) {
      showToast({
        title: 'সার্ভেটি ইতিমধ্যেই সম্পন্ন হয়েছে',
        description: 'ডুপ্লিকেট রিওয়ার্ড প্রতিরোধে প্রতিটি সার্ভে একবারই সম্পন্ন করা যায়।',
        variant: 'info',
      });
      return;
    }

    if (platformSettings.maintenanceMode) {
      showToast({
        title: 'প্ল্যাটফর্ম মেইনটেন্যান্স মোডে আছে',
        variant: 'warning',
      });
      return;
    }

    setStartingSurveyId(survey.id);
    try {
      await functionsService.startSurveySession(survey.id);
      setSelectedSurvey(survey);
      setAnswers({});
    } catch (err) {
      showToast({
        title: 'সার্ভে সেশন শুরু করা যায়নি',
        description:
          err instanceof Error
            ? err.message
            : 'সার্ভে সেশন শুরু করতে Firebase Cloud Functions ডিপ্লয় থাকতে হবে।',
        variant: 'error',
      });
    } finally {
      setStartingSurveyId(null);
    }
  };

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSurvey || !isAuthenticated) return;

    const missing = selectedSurvey.sampleQuestions.some((q) => !answers[q.id]);
    if (missing) {
      showToast({
        title: 'সকল প্রশ্নের উত্তর নির্বাচন করুন',
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await functionsService.submitSurveyCompletion(selectedSurvey.id, answers);
      showToast({
        title: 'সার্ভে ভেরিফায়েড ও রিওয়ার্ড যুক্ত হয়েছে',
        description: res.message,
        variant: 'success',
      });
      setSelectedSurvey(null);
    } catch (err) {
      showToast({
        title: 'সার্ভে যাচাই ব্যর্থ হয়েছে',
        description:
          err instanceof Error
            ? err.message
            : 'সার্ভে রিওয়ার্ড কেবল সার্ভার-ভেরিফায়েড Cloud Functions দ্বারা প্রদান করা হয়।',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const externalLaunchUrl =
    selectedSurvey?.surveyUrl && user
      ? buildSafeSurveyLaunchUrl(selectedSurvey.surveyUrl, user.uid, selectedSurvey.id)
      : '';

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="সার্ভে পূরণ করে আয় করুন"
        subtitle="সার্ভার-ভেরিফায়েড ও পার্টনার কলব্যাক ভিত্তিক সার্ভে রিওয়ার্ড"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Survey Earnings Summary */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-xs font-medium text-[#665560]">সার্ভে আয়</p>
              <p className="text-lg sm:text-xl font-extrabold text-[#15803D] tabular-nums mt-0.5 flex items-center gap-1">
                <Wallet className="w-4 h-4 text-[#E60073] shrink-0" />
                {formatTaka(surveyEarnings)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#665560]">সম্পন্ন সার্ভে</p>
              <p className="text-lg sm:text-xl font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                {completedSurveys.length} টি
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-[#665560]">পেন্ডিং সার্ভে</p>
              <p className="text-lg sm:text-xl font-extrabold text-[#E60073] tabular-nums mt-0.5">
                {pendingSurveys.length} টি
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E5966] pt-2 border-t border-[#F8E4EF]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#E60073] shrink-0" />
              <span>প্রতিটি সার্ভে সম্পন্ন হওয়ার পর সার্ভার বা পার্টনার কলব্যাক যাচাই করে রিওয়ার্ড প্রদান করা হয়।</span>
            </span>
            {!isAuthenticated && (
              <Link to="/login" className="font-bold text-[#E60073] hover:underline">
                লগইন করুন →
              </Link>
            )}
          </div>
        </section>

        {/* Section Switcher: Available / Pending / Completed */}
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
            উপলব্ধ সার্ভে ({visibleSurveys.length})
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
            পেন্ডিং সার্ভে ({pendingSurveys.length})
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
            সম্পন্ন সার্ভে ({completedSurveys.length})
          </button>
        </div>

        {sectionTab === 'available' && (
          <>
            <div className="flex items-center gap-1.5 p-1 bg-[#FFEBF4] rounded-xl overflow-x-auto">
              {SURVEY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={cn(
                    'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0',
                    category === tab.id
                      ? 'bg-[#E60073] text-white'
                      : 'text-[#5C4854] hover:text-[#1D1219]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {visibleSurveys.length === 0 ? (
              <EmptyState
                title="কোনো সক্রিয় সার্ভে পাওয়া যায়নি"
                description={
                  isLiveFirestore
                    ? 'অ্যাডমিন প্যানেল থেকে নতুন সার্ভে প্রকাশিত হলে এখানে দেখা যাবে।'
                    : 'এই ক্যাটাগরিতে বর্তমানে কোনো সক্রিয় সার্ভে নেই। অন্য ট্যাব দেখুন।'
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleSurveys.map((survey) => {
                  const isCompleted = Boolean(completedMap[survey.id]);
                  const isPending = pendingSurveys.some((p) => p.surveyId === survey.id);
                  const isStarting = startingSurveyId === survey.id;

                  return (
                    <article
                      key={survey.id}
                      className="bg-white border border-[#F3D8E6] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#F0A9CE] transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-[#7A6873]">
                          <span className="font-semibold text-[#523E49]">{survey.partner}</span>
                          <span className="tabular-nums">{survey.completions} জন সম্পন্ন করেছে</span>
                        </div>
                        <h2 className="text-base font-bold text-[#1D1219] leading-snug">
                          {survey.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#665560] leading-relaxed">
                          {survey.description}
                        </p>
                      </div>

                      <div className="pt-3.5 border-t border-[#F8E4EF] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs text-[#665560] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#E60073]" />
                            {survey.durationMin} মিনিট
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <HelpCircle className="w-3.5 h-3.5 text-[#E60073]" />
                            {survey.questionsCount} প্রশ্ন
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-sm font-bold text-[#15803D]">
                            +{formatTaka(survey.reward)}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isCompleted || isStarting}
                          onClick={() => handleStartSurvey(survey)}
                          className={cn(
                            'text-xs sm:text-sm font-semibold px-4 min-h-[40px] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all',
                            isCompleted
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed'
                              : 'brand-gradient hover:brightness-105 text-white disabled:opacity-60'
                          )}
                        >
                          {isStarting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isCompleted ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <ClipboardCheck className="w-4 h-4" />
                          )}
                          <span>
                            {isCompleted
                              ? 'সম্পন্ন'
                              : isPending
                                ? 'চালিয়ে যান'
                                : 'সার্ভে শুরু করুন'}
                          </span>
                        </button>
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
            {pendingSurveys.length === 0 ? (
              <EmptyState
                title="কোনো পেন্ডিং সার্ভে নেই"
                description="কোনো সার্ভে শুরু করলে এবং পার্টনার কলব্যাক বা উত্তর জমা বাকি থাকলে এখানে দেখা যাবে।"
              />
            ) : (
              pendingSurveys.map((rec) => {
                const matchSurvey = surveys.find((s) => s.id === rec.surveyId);
                return (
                  <div
                    key={rec.id}
                    className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                        <Hourglass className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1D1219] truncate">
                          {rec.surveyTitle || matchSurvey?.title || rec.surveyId}
                        </p>
                        <p className="text-xs text-[#6E5966] mt-0.5">
                          শুরু হয়েছে: {rec.startedAt || rec.completedAt}
                          {rec.provider ? ` · ${rec.provider}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <StatusLabel status="pending" />
                      {matchSurvey && (
                        <button
                          type="button"
                          onClick={() => handleStartSurvey(matchSurvey)}
                          className="px-3.5 min-h-[38px] rounded-xl brand-gradient text-white text-xs font-semibold"
                        >
                          চালিয়ে যান
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {sectionTab === 'completed' && (
          <section className="space-y-3">
            {completedSurveys.length === 0 ? (
              <EmptyState
                title="এখনো কোনো সার্ভে সম্পন্ন হয়নি"
                description="সার্ভার-ভেরিফায়েড সম্পন্ন সার্ভেগুলোর তালিকা ও প্রাপ্ত রিওয়ার্ড এখানে প্রদর্শিত হবে।"
              />
            ) : (
              completedSurveys.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1D1219] truncate">
                        {rec.surveyTitle || rec.surveyId}
                      </p>
                      <p className="text-xs text-[#6E5966] mt-0.5">
                        {rec.completedAt}
                        {rec.providerTransactionId
                          ? ` · Ref: ${rec.providerTransactionId.slice(0, 14)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-[#15803D] tabular-nums">
                      +{formatTaka(rec.rewardCredited)}
                    </p>
                    <StatusLabel status="completed" />
                  </div>
                </div>
              ))
            )}
          </section>
        )}
      </div>

      {/* Survey Participation Modal (External Trusted Provider Link OR Internal Server-Validated Questions) */}
      <Modal
        open={Boolean(selectedSurvey)}
        onClose={() => !submitting && setSelectedSurvey(null)}
        title={selectedSurvey?.title ?? ''}
        subtitle={
          selectedSurvey
            ? `${selectedSurvey.partner} · রিওয়ার্ড ${formatTaka(selectedSurvey.reward)}`
            : ''
        }
      >
        {selectedSurvey && externalLaunchUrl ? (
          <div className="space-y-4">
            <p className="text-sm text-[#55444E] leading-relaxed">{selectedSurvey.description}</p>
            <div className="bg-[#FFF5FA] border border-[#F5D3E4] rounded-xl p-3.5 text-xs text-[#5E4A56] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
              <span>
                এই সার্ভেটি অনুমোদিত সার্ভে পার্টনার প্ল্যাটফর্মে সম্পন্ন করতে হবে। সার্ভে শেষ হলে
                পার্টনার সার্ভার কলব্যাকের মাধ্যমে স্বয়ংক্রিয়ভাবে যাচাই হয়ে আপনার ওয়ালেটে{' '}
                <strong>{formatTaka(selectedSurvey.reward)}</strong> যুক্ত হবে।
              </span>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectedSurvey(null)}
                className="px-4 min-h-[42px] rounded-xl border border-[#EAD0DE] text-sm font-semibold text-[#55444E]"
              >
                বন্ধ করুন
              </button>
              <a
                href={externalLaunchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 min-h-[42px] rounded-xl brand-gradient text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <span>পার্টনার সার্ভে খুলুন</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        ) : (
          selectedSurvey && (
            <form onSubmit={handleSubmitSurvey} className="space-y-5">
              {selectedSurvey.sampleQuestions.map((q, idx) => (
                <fieldset key={q.id} className="space-y-2.5">
                  <legend className="text-sm font-bold text-[#1D1219]">
                    {idx + 1}. {q.prompt}
                  </legend>
                  <div className="space-y-2">
                    {q.options.map((option) => {
                      const checked = answers[q.id] === option;
                      return (
                        <label
                          key={option}
                          className={cn(
                            'flex items-center gap-3 px-3.5 py-3 rounded-xl border text-sm cursor-pointer transition-colors',
                            checked
                              ? 'border-[#E60073] bg-[#FFF5FA] text-[#1D1219] font-semibold'
                              : 'border-[#EAD0DE] hover:border-[#E60073]/50 text-[#55444E]'
                          )}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={option}
                            checked={checked}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: option }))}
                            className="accent-[#E60073] w-4 h-4"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedSurvey(null)}
                  className="px-4 min-h-[42px] rounded-xl border border-[#EAD0DE] text-sm font-semibold text-[#55444E]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 min-h-[42px] rounded-xl brand-gradient text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'যাচাই হচ্ছে...' : 'উত্তর জমা দিন'}</span>
                </button>
              </div>
            </form>
          )
        )}
      </Modal>
    </div>
  );
}
