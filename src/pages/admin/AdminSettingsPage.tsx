import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Gift,
  Loader2,
  Save,
  ShieldCheck,
  Sliders,
  UserPlus,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import { isFirebaseConfigured, resolvedFirebaseConfig } from '../../services/firebase';
import { FIREBASE_COLLECTIONS } from '../../services/firebaseConfig';
import type { PlatformSettings } from '../../types';
import { cn } from '../../utils/cn';

export function AdminSettingsPage() {
  const { admin } = useAdminAuth();
  const { settings, settingsLoadedFromFirestore } = useAdminData();
  const { showToast } = useToast();

  const [form, setForm] = useState<PlatformSettings>(() => ({
    ...settings,
    methodsEnabled: { ...settings.methodsEnabled },
    dailyBonusStreakRewards: [...settings.dailyBonusStreakRewards],
  }));
  const [saving, setSaving] = useState(false);
  const [confirmMaintenanceOpen, setConfirmMaintenanceOpen] = useState(false);

  useEffect(() => {
    setForm({
      ...settings,
      methodsEnabled: { ...settings.methodsEnabled },
      dailyBonusStreakRewards: [...settings.dailyBonusStreakRewards],
    });
  }, [settings]);

  const projectIdLabel = resolvedFirebaseConfig?.projectId ?? 'কনফিগার করা নেই';

  const persistSettings = async (nextSettings: PlatformSettings) => {
    if (!admin) return;
    if (nextSettings.maxWithdrawAmount < nextSettings.minWithdrawAmount) {
      showToast({
        title: 'উইথড্র সীমা সঠিক নয়',
        description: 'সর্বোচ্চ উইথড্র পরিমাণ অবশ্যই সর্বনিম্ন উইথড্র পরিমাণের সমান বা বেশি হতে হবে।',
        variant: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      await adminService.savePlatformSettings(
        { uid: admin.uid, email: admin.email },
        nextSettings
      );
      showToast({
        title: 'প্ল্যাটফর্ম সেটিংস Firestore-এ সংরক্ষিত হয়েছে',
        description: `settings/platform (${projectIdLabel}) আপডেট হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে।`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'সেটিংস সংরক্ষণ ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'Firestore অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.maintenanceMode && !settings.maintenanceMode) {
      setConfirmMaintenanceOpen(true);
      return;
    }
    await persistSettings(form);
  };

  const toggleMethod = (key: keyof PlatformSettings['methodsEnabled']) => {
    setForm((prev) => ({
      ...prev,
      methodsEnabled: {
        ...prev.methodsEnabled,
        [key]: !prev.methodsEnabled[key],
      },
    }));
  };

  const updateStreakReward = (dayIndex: number, rawValue: string) => {
    const parsed = Math.max(0, Math.min(10000, Number(rawValue) || 0));
    setForm((prev) => {
      const nextRewards =
        prev.dailyBonusStreakRewards.length === 7
          ? [...prev.dailyBonusStreakRewards]
          : [5, 10, 12, 15, 20, 25, 50];
      nextRewards[dayIndex] = parsed;
      return {
        ...prev,
        dailyBonusStreakRewards: nextRewards,
      };
    });
  };

  return (
    <>
      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* General, Rewards & Withdrawal Rules */}
          <section className="xl:col-span-7 bg-white border border-[#F0D6E4] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#E60073]" />
                <h2 className="text-base font-bold text-[#1D1219]">
                  ওয়েবসাইট ও আয়ের কনফিগারেশন
                </h2>
              </div>
              <span className="text-xs font-medium text-[#7D6874]">
                {settingsLoadedFromFirestore ? 'Firestore-এর সাথে সিঙ্ক করা' : 'এখনো ইনিশিয়ালাইজ হয়নি'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="set-app-name" className="block text-xs font-semibold text-[#523E49]">
                  ওয়েবসাইটের নাম
                </label>
                <input
                  id="set-app-name"
                  type="text"
                  required
                  value={form.appName}
                  onChange={(e) => setForm({ ...form, appName: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-support-email" className="block text-xs font-semibold text-[#523E49]">
                  সাপোর্ট ইমেইল
                </label>
                <input
                  id="set-support-email"
                  type="email"
                  required
                  value={form.supportEmail}
                  onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-support-phone" className="block text-xs font-semibold text-[#523E49]">
                  সাপোর্ট ফোন নম্বর
                </label>
                <input
                  id="set-support-phone"
                  type="text"
                  required
                  value={form.supportPhone}
                  onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-daily-limit" className="block text-xs font-semibold text-[#523E49]">
                  দৈনিক বিজ্ঞাপন সীমা / ব্যবহারকারী
                </label>
                <input
                  id="set-daily-limit"
                  type="number"
                  min="1"
                  required
                  value={form.dailyAdLimitPerUser}
                  onChange={(e) =>
                    setForm({ ...form, dailyAdLimitPerUser: Number(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-ad-rate" className="block text-xs font-semibold text-[#523E49]">
                  ডিফল্ট বিজ্ঞাপন দেখার পুরস্কার (৳)
                </label>
                <input
                  id="set-ad-rate"
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={form.adViewRewardDefault}
                  onChange={(e) =>
                    setForm({ ...form, adViewRewardDefault: Number(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-ref-bonus" className="block text-xs font-semibold text-[#523E49]">
                  রেফারেল পুরস্কারের পরিমাণ (৳)
                </label>
                <input
                  id="set-ref-bonus"
                  type="number"
                  min="0"
                  required
                  value={form.referralSignupBonus}
                  onChange={(e) =>
                    setForm({ ...form, referralSignupBonus: Number(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-ref-pct" className="block text-xs font-semibold text-[#523E49]">
                  রেফারেল কমিশন (%)
                </label>
                <input
                  id="set-ref-pct"
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={form.referralCommissionPercent}
                  onChange={(e) =>
                    setForm({ ...form, referralCommissionPercent: Number(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-fee-pct" className="block text-xs font-semibold text-[#523E49]">
                  উইথড্র সার্ভিস ফি (%)
                </label>
                <input
                  id="set-fee-pct"
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  required
                  value={form.withdrawFeePercent}
                  onChange={(e) =>
                    setForm({ ...form, withdrawFeePercent: Number(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#F4DCE8] space-y-3">
              <h3 className="text-sm font-bold text-[#1D1219]">উইথড্র সীমা</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="set-min-wdr" className="block text-xs font-semibold text-[#523E49]">
                    সর্বনিম্ন উইথড্র (৳)
                  </label>
                  <input
                    id="set-min-wdr"
                    type="number"
                    min="1"
                    required
                    value={form.minWithdrawAmount}
                    onChange={(e) =>
                      setForm({ ...form, minWithdrawAmount: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="set-max-wdr" className="block text-xs font-semibold text-[#523E49]">
                    সর্বোচ্চ উইথড্র (৳)
                  </label>
                  <input
                    id="set-max-wdr"
                    type="number"
                    min="1"
                    required
                    value={form.maxWithdrawAmount}
                    onChange={(e) =>
                      setForm({ ...form, maxWithdrawAmount: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Daily Bonus & Consecutive Streak Rewards */}
            <div className="pt-4 border-t border-[#F4DCE8] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#E60073]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#1D1219]">দৈনিক বোনাস চেক-ইন</h3>
                    <p className="text-xs text-[#7D6874]">
                      দৈনিক চেক-ইন চালু/বন্ধ এবং ৭ দিনের ধারাবাহিক স্ট্রিক বোনাস নির্ধারণ করুন
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="দৈনিক বোনাস চালু বা বন্ধ করুন"
                  aria-checked={form.dailyBonusEnabled}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      dailyBonusEnabled: !prev.dailyBonusEnabled,
                    }))
                  }
                  className={cn(
                    'relative w-12 h-7 rounded-full transition-colors shrink-0',
                    form.dailyBonusEnabled ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                      form.dailyBonusEnabled && 'translate-x-5'
                    )}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="set-bonus-base" className="block text-xs font-semibold text-[#523E49]">
                    বেস দৈনিক পুরস্কার (৳)
                  </label>
                  <input
                    id="set-bonus-base"
                    type="number"
                    min="0"
                    max="10000"
                    step="0.5"
                    required
                    value={form.dailyBonusBaseReward}
                    onChange={(e) =>
                      setForm({ ...form, dailyBonusBaseReward: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
                <div className="rounded-xl bg-[#FFF6FA] border border-[#F3DCE8] px-3.5 py-2.5 flex items-center">
                  <p className="text-xs text-[#6E5966] leading-relaxed">
                    অবস্থা:{' '}
                    <span
                      className={cn(
                        'font-bold',
                        form.dailyBonusEnabled ? 'text-emerald-700' : 'text-rose-600'
                      )}
                    >
                      {form.dailyBonusEnabled ? 'ব্যবহারকারীদের জন্য চালু' : 'অ্যাডমিন কর্তৃক স্থগিত'}
                    </span>
                    । ক্লাউড ফাংশনের মাধ্যমে বাংলাদেশ সময়ে দিনে একবারই দাবি করা যায়।
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#523E49]">
                  ৭ দিনের ধারাবাহিক লগইন স্ট্রিক পুরস্কার (৳)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                    <div key={idx} className="space-y-1">
                      <label
                        htmlFor={`set-streak-day-${idx + 1}`}
                        className="block text-[11px] font-semibold text-[#6E5966]"
                      >
                        দিন {idx + 1}
                      </label>
                      <input
                        id={`set-streak-day-${idx + 1}`}
                        type="number"
                        min="0"
                        max="10000"
                        step="0.5"
                        required
                        value={form.dailyBonusStreakRewards[idx] ?? form.dailyBonusBaseReward}
                        onChange={(e) => updateStreakReward(idx, e.target.value)}
                        className="w-full h-10 px-2.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-semibold tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(230,0,115,0.24)] disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? 'Firestore-এ সংরক্ষণ হচ্ছে...' : 'ওয়েবসাইট সেটিংস সংরক্ষণ করুন'}</span>
              </button>
            </div>
          </section>

          {/* Platform Controls, Payment Methods & Firestore Collections */}
          <div className="xl:col-span-5 space-y-5">
            <section className="bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E60073]" />
                <h2 className="text-base font-bold text-[#1D1219]">
                  অ্যাক্সেস ও প্ল্যাটফর্ম স্ট্যাটাস
                </h2>
              </div>

              <div className="divide-y divide-[#F6E3ED]">
                <div className="py-3 first:pt-0 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#1D1219]">মেইনটেন্যান্স মোড</p>
                    <p className="text-xs text-[#7D6874]">
                      {form.maintenanceMode
                        ? 'চালু — পুরস্কার দাবি ও উইথড্র সাময়িকভাবে বন্ধ'
                        : 'বন্ধ — প্ল্যাটফর্ম স্বাভাবিকভাবে চলছে'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.maintenanceMode}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, maintenanceMode: !prev.maintenanceMode }))
                    }
                    className={cn(
                      'relative w-12 h-7 rounded-full transition-colors shrink-0',
                      form.maintenanceMode ? 'bg-rose-600' : 'bg-[#DFC9D5]'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                        form.maintenanceMode && 'translate-x-5'
                      )}
                    />
                  </button>
                </div>

                <div className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <UserPlus className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-[#1D1219]">ব্যবহারকারী নিবন্ধন</p>
                      <p className="text-xs text-[#7D6874]">
                        {form.registrationEnabled
                          ? 'খোলা — নতুন ব্যবহারকারীরা অ্যাকাউন্ট তৈরি করতে পারবেন'
                          : 'বন্ধ — নতুন অ্যাকাউন্ট নিবন্ধন স্থগিত আছে'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.registrationEnabled}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        registrationEnabled: !prev.registrationEnabled,
                      }))
                    }
                    className={cn(
                      'relative w-12 h-7 rounded-full transition-colors shrink-0',
                      form.registrationEnabled ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                        form.registrationEnabled && 'translate-x-5'
                      )}
                    />
                  </button>
                </div>

                <div className="py-3 last:pb-0 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#1D1219]">রেফারেল পুরস্কার</p>
                    <p className="text-xs text-[#7D6874]">
                      {form.referralRewardsEnabled
                        ? 'চালু — রেফারাররা সাইনআপ ও কমিশন বোনাস পাবেন'
                        : 'বন্ধ — রেফারেল পুরস্কার স্থগিত আছে'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.referralRewardsEnabled}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        referralRewardsEnabled: !prev.referralRewardsEnabled,
                      }))
                    }
                    className={cn(
                      'relative w-12 h-7 rounded-full transition-colors shrink-0',
                      form.referralRewardsEnabled ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                        form.referralRewardsEnabled && 'translate-x-5'
                      )}
                    />
                  </button>
                </div>
              </div>
            </section>

            <section className="bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E60073]" />
                <h2 className="text-base font-bold text-[#1D1219]">সমর্থিত পেমেন্ট মাধ্যম</h2>
              </div>

              <div className="divide-y divide-[#F6E3ED]">
                {(['bKash', 'Nagad', 'Rocket'] as const).map((key) => {
                  const enabled = form.methodsEnabled[key];
                  return (
                    <div key={key} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#1D1219]">{key}</p>
                        <p className="text-xs text-[#7D6874]">
                          {enabled ? 'উইথড্র ফর্মে সক্রিয় আছে' : 'উইথড্র ফর্ম থেকে লুকানো'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => toggleMethod(key)}
                        className={cn(
                          'relative w-12 h-7 rounded-full transition-colors shrink-0',
                          enabled ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
                        )}
                      >
                        <span
                          className={cn(
                            'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                            enabled && 'translate-x-5'
                          )}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#E60073]" />
                <h2 className="text-base font-bold text-[#1D1219]">সংযুক্ত Firebase প্রজেক্ট</h2>
              </div>
              <p className="text-xs text-[#665560] leading-relaxed">
                প্রজেক্ট:{' '}
                <span className="font-mono font-semibold text-[#1D1219]">{projectIdLabel}</span> ·
                অবস্থা:{' '}
                <span className="font-semibold text-emerald-700">
                  {isFirebaseConfigured ? 'লাইভ Firestore' : 'কনফিগার করা নেই'}
                </span>
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {Object.values(FIREBASE_COLLECTIONS).map((col) => (
                  <div
                    key={col}
                    className="px-3 py-1.5 rounded-xl bg-[#FDF7FA] border border-[#F3DCE8] font-mono text-[11px] text-[#523E49] truncate"
                  >
                    /{col}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmMaintenanceOpen}
        onClose={() => setConfirmMaintenanceOpen(false)}
        onConfirm={async () => {
          setConfirmMaintenanceOpen(false);
          await persistSettings(form);
        }}
        loading={saving}
        tone="danger"
        title="মেইনটেন্যান্স মোড চালু করবেন?"
        description="মেইনটেন্যান্স মোড চালু করলে পুনরায় বন্ধ না করা পর্যন্ত প্ল্যাটফর্মে পুরস্কার দাবি ও উইথড্র সাময়িকভাবে বন্ধ থাকবে। অ্যাডমিন প্যানেল সচল থাকবে।"
        confirmLabel="মেইনটেন্যান্স মোড চালু করুন"
      />
    </>
  );
}
