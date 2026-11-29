import { useState } from 'react';
import { ArrowLeft, Lock, LogIn, Mail } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';
import { FirebaseSetupBanner } from '../../components/common/FirebaseSetupBanner';
import { useToast } from '../../hooks/useToast';
import { authService, mapAuthError } from '../../services/authService';
import { isFirebaseConfigured } from '../../services/firebase';

export function LoginPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');
    if (!isFirebaseConfigured) {
      setErrorText('Firebase কনফিগার করা নেই। অনুগ্রহ করে .env ফাইল সেটআপ করুন।');
      return;
    }
    setSubmitting(true);
    try {
      await authService.loginWithEmail(email, password);
      showToast({
        title: 'সফলভাবে লগইন হয়েছে',
        description: 'আপনার ড্যাশবোর্ডে স্বাগতম।',
        variant: 'success',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setErrorText(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorText('');
    if (!isFirebaseConfigured) {
      setErrorText('Firebase কনফিগার করা নেই। অনুগ্রহ করে .env ফাইল সেটআপ করুন।');
      return;
    }
    setSubmitting(true);
    try {
      await authService.loginWithGoogle();
      showToast({
        title: 'Google অ্যাকাউন্টে লগইন সম্পন্ন',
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
                Ad View Earn লগইন
              </h1>
              <p className="text-sm text-[#665560] mt-1">
                আপনার অ্যাকাউন্টে প্রবেশ করে আয় ও ওয়ালেট পরিচালনা করুন
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#F3D8E6] rounded-3xl p-6 sm:p-7 shadow-[0_12px_36px_rgba(230,0,115,0.08)] space-y-4">
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-semibold text-[#523E49]">
                  ইমেইল ঠিকানা
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-pass" className="block text-xs font-semibold text-[#523E49]">
                    পাসওয়ার্ড
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#E60073] hover:underline"
                  >
                    পাসওয়ার্ড ভুলে গেছেন?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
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
                <LogIn className="w-4 h-4" />
                <span>{submitting ? 'লগইন হচ্ছে...' : 'লগইন করুন'}</span>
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
              onClick={handleGoogleLogin}
              className="w-full min-h-[44px] rounded-xl border border-[#EAD0DE] bg-white hover:bg-[#FFF5FA] text-sm font-semibold text-[#1D1219] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>Google দিয়ে লগইন করুন</span>
            </button>

            <p className="text-center text-xs text-[#665560] pt-1">
              নতুন ব্যবহারকারী?{' '}
              <Link to="/register" className="font-bold text-[#E60073] hover:underline">
                নতুন অ্যাকাউন্ট তৈরি করুন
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
