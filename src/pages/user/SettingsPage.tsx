import { useState } from 'react';
import { Bell, Globe, Lock, ShieldCheck } from 'lucide-react';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authService, mapAuthError } from '../../services/authService';
import { cn } from '../../utils/cn';

export function SettingsPage() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [bonusAlerts, setBonusAlerts] = useState(true);
  const [emailDigest, setEmailDigest] = useState(false);
  const [twoFactor, setTwoFactor] = useState(true);
  const [language, setLanguage] = useState<'bn' | 'en'>('bn');

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPass || newPass.length < 6) {
      showToast({
        title: 'কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন',
        variant: 'warning',
      });
      return;
    }
    if (newPass !== confirmPass) {
      showToast({
        title: 'নতুন পাসওয়ার্ড দুটি মিলছে না',
        variant: 'warning',
      });
      return;
    }
    if (isAuthenticated) {
      try {
        await authService.changePassword(currentPass, newPass);
        showToast({
          title: 'পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে',
          variant: 'success',
        });
      } catch (err) {
        showToast({
          title: 'পাসওয়ার্ড পরিবর্তন করা যায়নি',
          description: mapAuthError(err),
          variant: 'warning',
        });
        return;
      }
    } else {
      showToast({
        title: 'পাসওয়ার্ড পরিবর্তনের জন্য লগইন করুন',
        variant: 'info',
      });
    }
    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
  };

  const ToggleRow = ({
    title,
    desc,
    checked,
    onChange,
  }: {
    title: string;
    desc: string;
    checked: boolean;
    onChange: (next: boolean) => void;
  }) => (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#1D1219]">{title}</p>
        <p className="text-xs text-[#7A6873] mt-0.5">{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => {
          onChange(!checked);
          showToast({ title: 'পছন্দ আপডেট হয়েছে', variant: 'info' });
        }}
        className={cn(
          'relative w-12 h-7 rounded-full transition-colors shrink-0',
          checked ? 'bg-[#E60073]' : 'bg-[#DFC9D5]'
        )}
      >
        <span
          className={cn(
            'absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
            checked && 'translate-x-5'
          )}
        />
      </button>
    </div>
  );

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="সেটিংস"
        subtitle="নোটিফিকেশন, ভাষা এবং অ্যাকাউন্ট নিরাপত্তা নিয়ন্ত্রণ করুন"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Preferences */}
          <div className="lg:col-span-6 space-y-5">
            <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-2">
              <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2 mb-2">
                <Bell className="w-4 h-4 text-[#E60073]" />
                <span>নোটিফিকেশন পছন্দ</span>
              </h2>
              <div className="divide-y divide-[#F6E3ED]">
                <ToggleRow
                  title="পুশ নোটিফিকেশন"
                  desc="নতুন বিজ্ঞাপন ও সার্ভে এলে তাৎক্ষণিক বার্তা পান"
                  checked={pushEnabled}
                  onChange={setPushEnabled}
                />
                <ToggleRow
                  title="দৈনিক বোনাস রিমাইন্ডার"
                  desc="প্রতিদিন চেক-ইন স্ট্রিক মনে করিয়ে দিন"
                  checked={bonusAlerts}
                  onChange={setBonusAlerts}
                />
                <ToggleRow
                  title="ইমেইল সারাংশ"
                  desc="সাপ্তাহিক আয়ের রিপোর্ট ইমেইলে গ্রহণ করুন"
                  checked={emailDigest}
                  onChange={setEmailDigest}
                />
              </div>
            </section>

            <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#E60073]" />
                <span>অ্যাপের ভাষা</span>
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'bn' as const, label: 'বাংলা (ডিফল্ট)' },
                  { id: 'en' as const, label: 'English (Preview)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setLanguage(opt.id);
                      showToast({
                        title: opt.id === 'bn' ? 'বাংলা ভাষা নির্বাচিত' : 'English preference saved',
                        variant: 'info',
                      });
                    }}
                    className={cn(
                      'min-h-[44px] rounded-xl border text-sm font-semibold transition-colors',
                      language === opt.id
                        ? 'border-[#E60073] bg-[#FFF0F7] text-[#E60073]'
                        : 'border-[#EAD0DE] text-[#55444E] hover:bg-[#FFF5FA]'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Security & Password */}
          <div className="lg:col-span-6 space-y-5">
            <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5">
              <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2 mb-2">
                <ShieldCheck className="w-4 h-4 text-[#E60073]" />
                <span>অ্যাকাউন্ট নিরাপত্তা</span>
              </h2>
              <ToggleRow
                title="টু-ফ্যাক্টর ভেরিফিকেশন (2FA)"
                desc="উইথড্র রিকোয়েস্টের সময় অতিরিক্ত সুরক্ষা কোড চালু রাখুন"
                checked={twoFactor}
                onChange={setTwoFactor}
              />
            </section>

            <form
              onSubmit={handlePasswordSubmit}
              className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4"
            >
              <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#E60073]" />
                <span>পাসওয়ার্ড পরিবর্তন করুন</span>
              </h2>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="cur-pass" className="block text-xs font-semibold text-[#523E49]">
                    বর্তমান পাসওয়ার্ড
                  </label>
                  <input
                    id="cur-pass"
                    type="password"
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-pass" className="block text-xs font-semibold text-[#523E49]">
                    নতুন পাসওয়ার্ড
                  </label>
                  <input
                    id="new-pass"
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cfm-pass" className="block text-xs font-semibold text-[#523E49]">
                    নতুন পাসওয়ার্ড নিশ্চিত করুন
                  </label>
                  <input
                    id="cfm-pass"
                    type="password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    placeholder="আবার লিখুন"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold"
              >
                পাসওয়ার্ড আপডেট করুন
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
