import { useState } from 'react';
import { AlertTriangle, ArrowLeft, Gift, Lock, Mail, Phone, User, UserPlus } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';
import { FirebaseSetupBanner } from '../../components/common/FirebaseSetupBanner';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../../hooks/useToast';
import { authService, mapAuthError } from '../../services/authService';
import { isFirebaseConfigured } from '../../services/firebase';
import { functionsService } from '../../services/functionsService';
import { isValidBDPhone } from '../../utils/format';

export function RegisterPage() {
  const { platformSettings } = useAppState();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registrationClosed = !platformSettings.registrationEnabled;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    if (registrationClosed) {
      setErrorText('নতুন অ্যাকাউন্ট রেজিস্ট্রেশন বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।');
      return;
    }
    if (!isFirebaseConfigured) {
      setErrorText('Firebase কনফিগার করা নেই। অনুগ্রহ করে .env ফাইল সেটআপ করুন।');
      return;
    }
    if (name.trim().length < 2) {
      setErrorText('আপনার পূর্ণ নাম লিখুন।');
      return;
    }
    if (!isValidBDPhone(phone)) {
      setErrorText('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (password.length < 6) {
      setErrorText('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    setSubmitting(true);
    try {
      const cleanRef = referralCode.trim().toUpperCase();
      await authService.registerWithEmail({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        referredBy: cleanRef || undefined,
      });

      if (cleanRef) {
        try {
          await functionsService.registerReferralAttribution({ referralCode: cleanRef });
        } catch (refErr) {
          showToast({
            title: 'রেফারেল কোড পরবর্তীতে যাচাইযোগ্য',
            description:
              refErr instanceof Error
                ? refErr.message
                : 'অ্যাকাউন্ট তৈরি হয়েছে, রেফারেল পেজ থেকে পুনরায় কোড যাচাই করতে পারবেন।',
            variant: 'warning',
          });
        }
      }

      showToast({
        title: 'অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে',
        description: 'আপনার প্রোফাইল ও ওয়ালেট Firestore-এ সংরক্ষিত হয়েছে।',
        variant: 'success',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setErrorText(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorText('');
    if (registrationClosed) {
      setErrorText('নতুন অ্যাকাউন্ট রেজিস্ট্রেশন বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।');
      return;
    }
    setSubmitting(true);
    try {
      await authService.loginWithGoogle();
      const cleanRef = referralCode.trim().toUpperCase();
      if (cleanRef) {
        try {
          await functionsService.registerReferralAttribution({ referralCode: cleanRef });
        } catch {
          // Best-effort attribution; user can retry from ReferralPage
        }
      }
      showToast({
        title: 'Google দিয়ে রেজিস্ট্রেশন সম্পন্ন হয়েছে',
        variant: 'success',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setErrorText(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF7FA] flex flex-col">
      <FirebaseSetupBanner />
      <div className="flex-1 flex flex-col justify-center items-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-3">
            <div className="inline-flex">
              <BrandLogo size="lg" variant="on-white" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#1D1219] font-[var(--font-display)]">
                নতুন অ্যাকাউন্ট খুলুন
              </h1>
              <p className="text-sm text-[#665560] mt-1">
                নাম, ইমেইল, ফোন নম্বর ও পাসওয়ার্ড দিয়ে রেজিস্ট্রেশন সম্পন্ন করুন
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#F3D8E6] rounded-3xl p-6 sm:p-7 shadow-[0_12px_36px_rgba(230,0,115,0.08)] space-y-4">
            {registrationClosed && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="font-semibold leading-relaxed">
                  নতুন অ্যাকাউন্ট রেজিস্ট্রেশন বর্তমানে সাময়িকভাবে বন্ধ রয়েছে। আপনার আগে থেকেই অ্যাকাউন্ট থাকলে নিচে লগইন করুন।
                </p>
              </div>
            )}
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="space-y-1">
                <label htmlFor="reg-name" className="block text-xs font-semibold text-[#523E49]">
                  পূর্ণ নাম
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="আপনার নাম লিখুন"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-email" className="block text-xs font-semibold text-[#523E49]">
                  ইমেইল ঠিকানা
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#523E49]">
                  মোবাইল নম্বর
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-pass" className="block text-xs font-semibold text-[#523E49]">
                  পাসওয়ার্ড
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-ref" className="block text-xs font-semibold text-[#523E49]">
                  রেফারেল কোড (ঐচ্ছিক)
                </label>
                <div className="relative">
                  <Gift className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-ref"
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value)}
                    placeholder="যেমন: AVE2026RAFI"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono uppercase focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              {errorText && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {errorText}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_16px_rgba(230,0,115,0.28)] inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                <span>{submitting ? 'অ্যাকাউন্ট তৈরি হচ্ছে...' : 'রেজিস্ট্রেশন করুন'}</span>
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[#F3DCE8]" />
              <span className="px-3 text-xs text-[#8A7582]">অথবা</span>
              <div className="flex-1 border-t border-[#F3DCE8]" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignUp}
              className="w-full min-h-[44px] rounded-xl border border-[#EAD0DE] bg-white hover:bg-[#FFF5FA] text-sm font-semibold text-[#1D1219] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>Google দিয়ে চালিয়ে যান</span>
            </button>

            <p className="text-center text-xs text-[#665560] pt-1">
              ইতিমধ্যেই অ্যাকাউন্ট আছে?{' '}
              <Link to="/login" className="font-bold text-[#E60073] hover:underline">
                লগইন করুন
              </Link>
            </p>
          </div>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#665560] hover:text-[#E60073]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>হোম পেজে ফিরে যান</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
