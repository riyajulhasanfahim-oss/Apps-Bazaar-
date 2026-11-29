import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  ChevronRight,
  Headphones,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authService } from '../../services/authService';
import { formatTaka } from '../../utils/format';

export function ProfilePage() {
  const { profile, updateProfile } = useAppState();
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [district, setDistrict] = useState(profile.district);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email);
    setPhone(profile.phone);
    setDistrict(profile.district);
  }, [profile.name, profile.email, profile.phone, profile.district]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast({ title: 'আপনার নাম লিখুন', variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        district,
      });
      showToast({
        title: 'প্রোফাইল তথ্য আপডেট হয়েছে',
        description: isAuthenticated
          ? 'আপনার পরিবর্তন Firestore ডাটাবেসে সংরক্ষিত হয়েছে।'
          : 'প্রিভিউ সেশনে আপনার পরিবর্তন সংরক্ষিত হয়েছে।',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'প্রোফাইল আপডেট করা যায়নি',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      showToast({
        title: 'ছবি আপলোড করতে লগইন করুন',
        variant: 'info',
      });
      return;
    }
    setUploadingAvatar(true);
    try {
      const url = await authService.uploadProfileAvatar(user.uid, file);
      await updateProfile({ avatarUrl: url });
      showToast({
        title: 'প্রোফাইল ছবি আপডেট হয়েছে',
        description: 'Firebase Storage-এ নিরাপদে সংরক্ষিত হয়েছে।',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'ছবি আপলোড ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'warning',
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast({ title: 'লগআউট সম্পন্ন হয়েছে', variant: 'info' });
    navigate('/login');
  };

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="আমার প্রোফাইল"
        subtitle="অ্যাকাউন্টের ব্যক্তিগত তথ্য ও দ্রুত লিংক"
        backTo="/"
        rightSlot={
          isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>লগআউট</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="px-3.5 py-2 rounded-full bg-white text-[#E60073] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>লগইন</span>
            </Link>
          )
        }
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Profile Header Card */}
        <section className="bg-white border border-[#F3D8E6] rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#FFEBF4] shadow-md"
                />
              ) : (
                <div className="w-16 h-16 rounded-full brand-gradient text-white text-2xl font-extrabold flex items-center justify-center shadow-md">
                  {profile.avatarInitials}
                </div>
              )}
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border border-[#F0C7DC] text-[#E60073] flex items-center justify-center shadow-sm hover:bg-[#FFF0F7]"
                aria-label="প্রোফাইল ছবি পরিবর্তন করুন"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-extrabold text-[#1D1219] truncate">{profile.name}</h2>
                {profile.verified && <BadgeCheck className="w-5 h-5 text-[#E60073] shrink-0" />}
              </div>
              <p className="text-xs text-[#665560] mt-0.5">
                {profile.phone || 'ফোন নম্বর যুক্ত করুন'} · {profile.district}
              </p>
              <p className="text-xs text-[#7A6873] mt-0.5">
                সদস্য তারিখ: {profile.joinedDate} · আইডি:{' '}
                <span className="font-mono">{profile.id.slice(0, 12)}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-auto">
            <div className="bg-[#FFF5FA] border border-[#F4CDE1] rounded-2xl px-4 py-2.5 text-center">
              <p className="text-[11px] text-[#665560]">ব্যালেন্স</p>
              <p className="text-base font-extrabold text-[#E60073] tabular-nums">
                {formatTaka(profile.availableBalance)}
              </p>
            </div>
            <div className="bg-[#FFF5FA] border border-[#F4CDE1] rounded-2xl px-4 py-2.5 text-center">
              <p className="text-[11px] text-[#665560]">রেফারেল</p>
              <p className="text-base font-extrabold text-[#1D1219] tabular-nums">
                {profile.totalReferrals} জন
              </p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Edit Profile Form */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-[#1D1219]">ব্যক্তিগত তথ্য হালনাগাদ</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[#523E49]">
                  পূর্ণ নাম
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#523E49]">
                  মোবাইল নম্বর
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prof-email" className="block text-xs font-semibold text-[#523E49]">
                  ইমেইল ঠিকানা
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  disabled={isAuthenticated}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white disabled:opacity-70"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prof-district" className="block text-xs font-semibold text-[#523E49]">
                  জেলা
                </label>
                <select
                  id="prof-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                >
                  <option value="ঢাকা">ঢাকা</option>
                  <option value="চট্টগ্রাম">চট্টগ্রাম</option>
                  <option value="সিলেট">সিলেট</option>
                  <option value="রাজশাহী">রাজশাহী</option>
                  <option value="খুলনা">খুলনা</option>
                  <option value="বরিশাল">বরিশাল</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold disabled:opacity-60"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}
            </button>
          </form>

          {/* Quick Account Links */}
          <section className="lg:col-span-5 bg-white border border-[#F3D8E6] rounded-2xl p-3 divide-y divide-[#F6E3ED]">
            {[
              { to: '/wallet', label: 'ওয়ালেট ও অ্যাড ফান্ডস', icon: Wallet },
              { to: '/referral', label: 'আমার রেফারেল প্রোগ্রাম', icon: Users },
              { to: '/settings', label: 'অ্যাকাউন্ট সেটিংস ও নিরাপত্তা', icon: Settings },
              { to: '/support', label: 'হেল্প ও সাপোর্ট সেন্টার', icon: Headphones },
              { to: '/admin/login', label: 'অ্যাডমিন প্যানেল (/admin)', icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between gap-3 px-3 py-3.5 rounded-xl hover:bg-[#FFF5FA] transition-colors"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-[#1D1219]">
                    <span className="w-9 h-9 rounded-xl bg-[#FFEBF4] text-[#E60073] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span>{item.label}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#8A7582]" />
                </Link>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
