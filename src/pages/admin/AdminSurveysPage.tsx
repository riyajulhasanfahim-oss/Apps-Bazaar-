import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import type { SurveyItem } from '../../types';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

interface SurveyFormState {
  title: string;
  partner: string;
  category: SurveyItem['category'];
  description: string;
  durationMin: string;
  questionsCount: string;
  reward: string;
  status: SurveyItem['status'];
  surveyUrl: string;
  provider: NonNullable<SurveyItem['provider']>;
  firstQuestionPrompt: string;
  firstQuestionOptions: string;
}

const SURVEY_PROVIDER_LABELS: Record<NonNullable<SurveyItem['provider']>, string> = {
  direct_verified: 'সরাসরি সার্ভার-যাচাইকৃত',
  cpx_research: 'CPX Research S2S',
  bitlabs: 'BitLabs S2S',
  pollfish: 'Pollfish S2S',
  custom_postback: 'কাস্টম S2S পোস্টব্যাক',
};

const CATEGORY_BN: Record<SurveyItem['category'], string> = {
  consumer: 'ভোক্তা',
  finance: 'আর্থিক সেবা',
  tech: 'প্রযুক্তি',
  lifestyle: 'লাইফস্টাইল',
};

const EMPTY_SURVEY_FORM: SurveyFormState = {
  title: '',
  partner: '',
  category: 'consumer',
  description: '',
  durationMin: '4',
  questionsCount: '6',
  reward: '30',
  status: 'active',
  surveyUrl: '',
  provider: 'direct_verified',
  firstQuestionPrompt: 'এই সেবা সম্পর্কে আপনার সামগ্রিক মতামত কী?',
  firstQuestionOptions: 'খুব ভালো, ভালো, মোটামুটি',
};

export function AdminSurveysPage() {
  const { admin } = useAdminAuth();
  const { loading, surveys, surveyCompletions, users } = useAdminData();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState<'catalog' | 'completions'>('catalog');
  const [completionSurveyFilter, setCompletionSurveyFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSurvey, setEditingSurvey] = useState<SurveyItem | null>(null);
  const [form, setForm] = useState<SurveyFormState>(EMPTY_SURVEY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SurveyItem | null>(null);

  const userNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach((u) => {
      map[u.id] = u.name;
    });
    return map;
  }, [users]);

  const surveyTitleMap = useMemo(() => {
    const map: Record<string, string> = {};
    surveys.forEach((s) => {
      map[s.id] = s.title;
    });
    return map;
  }, [surveys]);

  const filteredSurveys = surveys.filter((item) => {
    const matchStatus = statusFilter === 'all' || item.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.partner.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const filteredCompletions = surveyCompletions.filter((rec) => {
    const matchSurvey =
      completionSurveyFilter === 'all' || rec.surveyId === completionSurveyFilter;
    const q = search.trim().toLowerCase();
    const resolvedUser = (rec.userName || userNameMap[rec.userId] || '').toLowerCase();
    const resolvedSurvey = (rec.surveyTitle || surveyTitleMap[rec.surveyId] || '').toLowerCase();
    const matchSearch =
      !q ||
      rec.userId.toLowerCase().includes(q) ||
      rec.surveyId.toLowerCase().includes(q) ||
      resolvedUser.includes(q) ||
      resolvedSurvey.includes(q);
    return matchSurvey && matchSearch;
  });

  const openCreateModal = () => {
    setEditingSurvey(null);
    setForm(EMPTY_SURVEY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (item: SurveyItem) => {
    setEditingSurvey(item);
    const firstQ = item.sampleQuestions?.[0];
    setForm({
      title: item.title,
      partner: item.partner,
      category: item.category,
      description: item.description,
      durationMin: String(item.durationMin),
      questionsCount: String(item.questionsCount),
      reward: String(item.reward),
      status: item.status,
      surveyUrl: item.surveyUrl ?? '',
      provider: item.provider ?? 'direct_verified',
      firstQuestionPrompt: firstQ?.prompt || 'এই সেবা সম্পর্কে আপনার মতামত কী?',
      firstQuestionOptions: firstQ?.options?.join(', ') || 'খুব ভালো, ভালো, মোটামুটি',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admin) return;
    if (form.title.trim().length < 2 || form.partner.trim().length < 2) {
      showToast({ title: 'সার্ভের শিরোনাম ও পার্টনার প্রতিষ্ঠানের নাম লিখুন', variant: 'warning' });
      return;
    }

    const trimmedSurveyUrl = form.surveyUrl.trim();
    if (trimmedSurveyUrl && !trimmedSurveyUrl.startsWith('https://')) {
      showToast({
        title: 'সঠিক সার্ভে লিংক দিন',
        description: 'বহিরাগত সার্ভে লিংক অবশ্যই https:// দিয়ে শুরু হতে হবে।',
        variant: 'warning',
      });
      return;
    }

    const parsedOptions = form.firstQuestionOptions
      .split(',')
      .map((opt) => opt.trim())
      .filter(Boolean);

    const sampleQuestions =
      editingSurvey && editingSurvey.sampleQuestions.length > 1
        ? [
            {
              id: editingSurvey.sampleQuestions[0].id || 'q1',
              prompt: form.firstQuestionPrompt.trim() || 'আপনার মতামত দিন',
              options: parsedOptions.length > 0 ? parsedOptions : ['হ্যাঁ', 'না'],
            },
            ...editingSurvey.sampleQuestions.slice(1),
          ]
        : [
            {
              id: 'q1',
              prompt: form.firstQuestionPrompt.trim() || 'আপনার মতামত দিন',
              options: parsedOptions.length > 0 ? parsedOptions : ['খুব ভালো', 'ভালো', 'মোটামুটি'],
            },
          ];

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        partner: form.partner.trim(),
        category: form.category,
        description: form.description.trim() || 'এই সার্ভেটি সম্পন্ন করে যাচাইকৃত রিওয়ার্ড অর্জন করুন।',
        durationMin: Number(form.durationMin) || 4,
        questionsCount: Number(form.questionsCount) || 5,
        reward: Number(form.reward) || 0,
        status: form.status,
        surveyUrl: trimmedSurveyUrl || undefined,
        provider: form.provider,
        sampleQuestions,
      };

      if (editingSurvey) {
        await adminService.updateSurvey(
          { uid: admin.uid, email: admin.email },
          editingSurvey.id,
          payload
        );
        showToast({ title: 'সার্ভে Firestore-এ আপডেট হয়েছে', variant: 'success' });
      } else {
        await adminService.createSurvey({ uid: admin.uid, email: admin.email }, payload);
        showToast({ title: 'নতুন সার্ভে প্রকাশিত হয়েছে', variant: 'success' });
      }
      setModalOpen(false);
      setEditingSurvey(null);
      setForm(EMPTY_SURVEY_FORM);
    } catch (err) {
      showToast({
        title: 'সার্ভে সংরক্ষণ ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'Firestore অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: SurveyItem) => {
    if (!admin) return;
    setBusyId(item.id);
    try {
      const next = await adminService.toggleSurveyStatus(
        { uid: admin.uid, email: admin.email },
        item.id,
        item.status,
        item.title
      );
      showToast({
        title: next === 'active' ? 'সার্ভে চালু করা হয়েছে' : 'সার্ভে বিরতিতে রাখা হয়েছে',
        description: item.title,
        variant: 'info',
      });
    } catch (err) {
      showToast({
        title: 'সার্ভের অবস্থা পরিবর্তন ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !admin) return;
    setBusyId(deleteTarget.id);
    try {
      await adminService.deleteSurvey(
        { uid: admin.uid, email: admin.email },
        deleteTarget.id,
        deleteTarget.title
      );
      showToast({ title: 'সার্ভে Firestore থেকে মুছে ফেলা হয়েছে', variant: 'warning' });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        title: 'সার্ভে মোছা ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const verifiedCompletionsCount = surveyCompletions.filter(
    (rec) => rec.status === 'completed'
  ).length;
  const pendingCompletionsCount = surveyCompletions.filter(
    (rec) => rec.status === 'pending'
  ).length;

  const totalCompletions = Math.max(
    surveys.reduce((s, item) => s + item.completions, 0),
    verifiedCompletionsCount
  );

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminMetricCard
          label="মোট সার্ভে"
          value={String(surveys.length)}
          icon={<ClipboardList className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="সক্রিয় সার্ভে"
          value={String(surveys.filter((s) => s.status === 'active').length)}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="সম্পন্ন রেকর্ড"
          value={totalCompletions.toLocaleString('en-US')}
          deltaText={`${verifiedCompletionsCount} টি যাচাইকৃত · ${pendingCompletionsCount} টি অপেক্ষমাণ`}
          icon={<FileCheck2 className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
      </section>

      {/* Switch between Surveys Catalog and Survey Completion Records */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#F0D6E4] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setViewMode('catalog');
              setSearch('');
            }}
            className={cn(
              'px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap',
              viewMode === 'catalog'
                ? 'bg-[#E60073] text-white'
                : 'text-[#665560] hover:text-[#1D1219]'
            )}
          >
            সার্ভে তালিকা ({surveys.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('completions');
              setCompletionSurveyFilter('all');
              setSearch('');
            }}
            className={cn(
              'px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap',
              viewMode === 'completions'
                ? 'bg-[#E60073] text-white'
                : 'text-[#665560] hover:text-[#1D1219]'
            )}
          >
            সম্পন্ন রেকর্ড ({surveyCompletions.length})
          </button>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[40px] px-4 rounded-xl brand-gradient hover:brightness-105 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন সার্ভে তৈরি করুন</span>
        </button>
      </div>

      {viewMode === 'catalog' ? (
        <>
          <DataTableToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="সার্ভের শিরোনাম, পার্টনার বা আইডি দিয়ে খুঁজুন..."
            activeFilter={statusFilter}
            onFilterChange={setStatusFilter}
            filters={[
              { value: 'all', label: 'সব' },
              { value: 'active', label: 'সক্রিয়' },
              { value: 'paused', label: 'বিরতিতে' },
            ]}
          />

          {loading ? (
            <TableSkeleton rows={5} cols={7} />
          ) : filteredSurveys.length === 0 ? (
            <EmptyState
              title="কোনো সার্ভে পাওয়া যায়নি"
              description={
                surveys.length === 0
                  ? 'ব্যবহারকারীদের অংশগ্রহণের জন্য আপনার প্রথম সার্ভে তৈরি করুন।'
                  : 'ফিল্টার বা সার্চ টেক্সট পরিবর্তন করে আবার চেষ্টা করুন।'
              }
              action={
                surveys.length === 0 ? (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="min-h-[44px] px-5 rounded-xl brand-gradient text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>প্রথম সার্ভে তৈরি করুন</span>
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                      <th className="py-3 px-5">সার্ভে</th>
                      <th className="py-3 px-4">ক্যাটাগরি</th>
                      <th className="py-3 px-4 text-right">প্রশ্ন</th>
                      <th className="py-3 px-4 text-right">রিওয়ার্ড</th>
                      <th className="py-3 px-4 text-right">সম্পন্ন</th>
                      <th className="py-3 px-4">অবস্থা</th>
                      <th className="py-3 px-5 text-right">কার্যক্রম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F6E3ED] text-sm">
                    {filteredSurveys.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FFF9FC]">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-[#1D1219]">{item.title}</p>
                            {item.surveyUrl && (
                              <a
                                href={item.surveyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={item.surveyUrl}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#E60073] hover:underline shrink-0"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>লিংক</span>
                              </a>
                            )}
                          </div>
                          <p className="text-xs text-[#7D6874]">
                            {item.partner} · {SURVEY_PROVIDER_LABELS[item.provider || 'direct_verified']} ·{' '}
                            <span className="font-mono">{item.id.slice(0, 10)}</span>
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#665560]">
                          {CATEGORY_BN[item.category] ?? item.category}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-[#523E49]">
                          {item.questionsCount} টি
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums text-emerald-700">
                          {formatTaka(item.reward)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setCompletionSurveyFilter(item.id);
                              setViewMode('completions');
                            }}
                            className="text-xs font-bold tabular-nums text-[#E60073] hover:underline whitespace-nowrap"
                          >
                            {item.completions.toLocaleString('en-US')} টি রেকর্ড
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusLabel status={item.status} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg border border-[#EAD0DE] text-[#54414C] hover:border-[#E60073] hover:text-[#E60073]"
                              aria-label={`${item.title} সম্পাদনা`}
                              title="সম্পাদনা"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleToggleStatus(item)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#EAD0DE] text-xs font-semibold text-[#54414C] hover:border-[#E60073] hover:text-[#E60073] inline-flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                            >
                              {busyId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : item.status === 'active' ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  <span>বিরতি</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5" />
                                  <span>চালু</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                              aria-label={`${item.title} মুছুন`}
                              title="মুছুন"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <DataTableToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="ব্যবহারকারীর নাম, UID বা সার্ভের শিরোনাম দিয়ে খুঁজুন..."
            activeFilter={completionSurveyFilter === 'all' ? 'all' : 'filtered'}
            onFilterChange={(val) => {
              if (val === 'all') setCompletionSurveyFilter('all');
            }}
            filters={
              completionSurveyFilter === 'all'
                ? [{ value: 'all', label: 'সকল সার্ভে' }]
                : [
                    { value: 'all', label: 'সকল সার্ভে' },
                    {
                      value: 'filtered',
                      label: `ফিল্টারকৃত: ${surveyTitleMap[completionSurveyFilter]?.slice(0, 20) || completionSurveyFilter}`,
                    },
                  ]
            }
          />

          {filteredCompletions.length === 0 ? (
            <EmptyState
              title="এখনো কোনো সার্ভে সম্পন্ন রেকর্ড নেই"
              description="Firestore survey_completions সংগ্রহে যাচাইকৃত রেকর্ড যুক্ত হলে এখানে প্রদর্শিত হবে।"
            />
          ) : (
            <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                      <th className="py-3 px-5">রেকর্ড আইডি</th>
                      <th className="py-3 px-4">ব্যবহারকারী</th>
                      <th className="py-3 px-4">সার্ভে</th>
                      <th className="py-3 px-4">অবস্থা</th>
                      <th className="py-3 px-4 text-right">ক্রেডিটকৃত রিওয়ার্ড</th>
                      <th className="py-3 px-5 text-right">সময়</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F6E3ED] text-sm">
                    {filteredCompletions.map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#FFF9FC]">
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#1D1219]">
                          <p>{rec.id.slice(0, 16)}</p>
                          {rec.providerTransactionId && (
                            <p className="text-[10px] font-normal text-[#7D6874] truncate max-w-[140px]">
                              S2S: {rec.providerTransactionId}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#1D1219]">
                            {rec.userName || userNameMap[rec.userId] || 'ব্যবহারকারী'}
                          </p>
                          <p className="text-xs font-mono text-[#7D6874]">{rec.userId}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#1D1219]">
                            {rec.surveyTitle || surveyTitleMap[rec.surveyId] || rec.surveyId}
                          </p>
                          <p className="text-xs font-mono text-[#7D6874]">{rec.surveyId}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusLabel status={rec.status || 'completed'} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums text-emerald-700">
                          {rec.status === 'completed'
                            ? `+${formatTaka(rec.rewardCredited)}`
                            : formatTaka(rec.rewardCredited)}
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs text-[#665560] tabular-nums">
                          {rec.completedAt || rec.startedAt || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Survey Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingSurvey ? 'সার্ভে সম্পাদনা করুন' : 'নতুন সার্ভে তৈরি করুন'}
        subtitle={
          editingSurvey
            ? `Firestore ডকুমেন্ট: ${editingSurvey.id}`
            : 'সরাসরি Cloud Firestore surveys সংগ্রহে সংরক্ষিত হবে'
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="srv-title" className="block text-xs font-semibold text-[#523E49]">
              সার্ভের শিরোনাম
            </label>
            <input
              id="srv-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: ডিজিটাল ব্যাংকিং অভিজ্ঞতা জরিপ"
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="srv-desc" className="block text-xs font-semibold text-[#523E49]">
              বিবরণ
            </label>
            <textarea
              id="srv-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="সার্ভেটির বিষয়বস্তু সংক্ষেপে লিখুন..."
              className="w-full p-3 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="srv-partner" className="block text-xs font-semibold text-[#523E49]">
                পার্টনার প্রতিষ্ঠান
              </label>
              <input
                id="srv-partner"
                type="text"
                required
                value={form.partner}
                onChange={(e) => setForm({ ...form, partner: e.target.value })}
                placeholder="গবেষণা প্রতিষ্ঠানের নাম"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="srv-cat" className="block text-xs font-semibold text-[#523E49]">
                ক্যাটাগরি
              </label>
              <select
                id="srv-cat"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as SurveyItem['category'] })
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              >
                <option value="consumer">ভোক্তা</option>
                <option value="finance">আর্থিক সেবা</option>
                <option value="tech">প্রযুক্তি</option>
                <option value="lifestyle">লাইফস্টাইল</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="srv-rew" className="block text-xs font-semibold text-[#523E49]">
                রিওয়ার্ড (৳)
              </label>
              <input
                id="srv-rew"
                type="number"
                min="0"
                max="5000"
                required
                value={form.reward}
                onChange={(e) => setForm({ ...form, reward: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="srv-q" className="block text-xs font-semibold text-[#523E49]">
                প্রশ্ন সংখ্যা
              </label>
              <input
                id="srv-q"
                type="number"
                min="1"
                max="100"
                required
                value={form.questionsCount}
                onChange={(e) => setForm({ ...form, questionsCount: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="srv-dur" className="block text-xs font-semibold text-[#523E49]">
                সময় (মি.)
              </label>
              <input
                id="srv-dur"
                type="number"
                min="1"
                max="60"
                required
                value={form.durationMin}
                onChange={(e) => setForm({ ...form, durationMin: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="srv-status" className="block text-xs font-semibold text-[#523E49]">
                অবস্থা
              </label>
              <select
                id="srv-status"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as SurveyItem['status'] })
                }
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              >
                <option value="active">সক্রিয়</option>
                <option value="paused">বিরতিতে</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F4DCE8]">
            <div className="space-y-1">
              <label htmlFor="srv-provider" className="block text-xs font-semibold text-[#523E49]">
                ভেরিফিকেশন প্রোভাইডার
              </label>
              <select
                id="srv-provider"
                value={form.provider}
                onChange={(e) =>
                  setForm({
                    ...form,
                    provider: e.target.value as NonNullable<SurveyItem['provider']>,
                  })
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              >
                <option value="direct_verified">সরাসরি সার্ভার-যাচাইকৃত সার্ভে</option>
                <option value="cpx_research">CPX Research (S2S Postback)</option>
                <option value="bitlabs">BitLabs (S2S Postback)</option>
                <option value="pollfish">Pollfish (S2S Postback)</option>
                <option value="custom_postback">কাস্টম S2S পোস্টব্যাক</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="srv-url" className="block text-xs font-semibold text-[#523E49]">
                বহিরাগত সার্ভে লিংক (ঐচ্ছিক HTTPS)
              </label>
              <input
                id="srv-url"
                type="url"
                value={form.surveyUrl}
                onChange={(e) => setForm({ ...form, surveyUrl: e.target.value })}
                placeholder="https://partner.example.com/survey/..."
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-xs font-mono focus:outline-none focus:border-[#E60073]"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#7D6874]">
            অ্যাপের ভেতরের সার্ভার-যাচাইকৃত সার্ভের জন্য বহিরাগত লিংক খালি রাখুন। HTTPS লিংক দিলে
            সার্ভার-টু-সার্ভার পোস্টব্যাকের মাধ্যমে রিওয়ার্ড যুক্ত হবে।
          </p>

          <div className="pt-2 border-t border-[#F4DCE8] space-y-3">
            <p className="text-xs font-bold text-[#1D1219]">প্রাথমিক সার্ভে প্রশ্ন</p>
            <div className="space-y-1">
              <label htmlFor="srv-q1" className="block text-xs font-semibold text-[#523E49]">
                প্রশ্ন
              </label>
              <input
                id="srv-q1"
                type="text"
                value={form.firstQuestionPrompt}
                onChange={(e) => setForm({ ...form, firstQuestionPrompt: e.target.value })}
                className="w-full h-10 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="srv-opts" className="block text-xs font-semibold text-[#523E49]">
                উত্তরের অপশনসমূহ (কমা দিয়ে আলাদা করুন)
              </label>
              <input
                id="srv-opts"
                type="text"
                value={form.firstQuestionOptions}
                onChange={(e) => setForm({ ...form, firstQuestionOptions: e.target.value })}
                placeholder="খুব ভালো, ভালো, মোটামুটি"
                className="w-full h-10 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#F4DCE8]">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 rounded-xl border border-[#EAD0DE] text-xs font-semibold text-[#54414C]"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 rounded-xl brand-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingSurvey ? 'পরিবর্তন সংরক্ষণ করুন' : 'সার্ভে প্রকাশ করুন'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        tone="danger"
        title={`"${deleteTarget?.title ?? ''}" মুছে ফেলবেন?`}
        description="এটি Firestore থেকে সার্ভেটি স্থায়ীভাবে মুছে ফেলবে। পূর্বের survey_completions রেকর্ড অক্ষত থাকবে।"
        confirmLabel="সার্ভে মুছুন"
      />
    </div>
  );
}
