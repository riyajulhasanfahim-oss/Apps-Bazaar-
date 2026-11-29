import { useState } from 'react';
import { ArrowLeft, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';
import { FirebaseSetupBanner } from '../../components/common/FirebaseSetupBanner';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useToast } from '../../hooks/useToast';
import { mapAuthError } from '../../services/authService';
import { isFirebaseConfigured } from '../../services/firebase';

export function AdminLoginPage() {
  const { isAuthenticated, loading, loginWithEmail, loginWithGoogle } = useAdminAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isFirebaseConfigured) {
      setError('Firebase কনফিগার করা নেই। অনুগ্রহ করে .env ফাইলে Firebase তথ্য যুক্ত করুন।');
      return;
    }
    if (!email.includes('@') || password.length < 6) {
      setError('অনুগ্রহ করে সঠিক অ্যাডমিন ইমেইল ও পাসওয়ার্ড দিন।');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(email.trim(), password);
      showToast({
        title: 'অ্যাডমিন কনসোলে লগইন সম্পন্ন হয়েছে',
        description: 'Firebase অ্যাডমিন যাচাইকরণ সফল হয়েছে।',
        variant: 'success',
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    setError('');
    if (!isFirebaseConfigured) {
      setError('Firebase কনফিগার করা নেই।');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithGoogle();
      showToast({
        title: 'Google দিয়ে যাচাইকৃত অ্যাডমিন লগইন সম্পন্ন',
        variant: 'success',
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCF6F9] flex flex-col overflow-x-hidden">
      <FirebaseSetupBanner />
      <div className="flex-1 flex flex-col justify-center items-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-3">
            <div className="inline-flex">
              <BrandLogo size="lg" variant="on-white" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#1D1219] font-[var(--font-display)]">
                অ্যাডমিন প্যানেল লগইন
              </h1>
              <p className="text-sm text-[#6E5966] mt-1">
                যাচাইকৃত Firebase অ্যাডমিন অ্যাকাউন্ট দিয়ে প্রবেশ করুন
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#F0D6E4] rounded-3xl p-6 sm:p-7 shadow-[0_12px_36px_rgba(230,0,115,0.08)] space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="admin-email" className="block text-xs font-semibold text-[#523E49]">
                  অ্যাডমিন ইমেইল
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    required
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="admin-password" className="block text-xs font-semibold text-[#523E49]">
                  পাসওয়ার্ড
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <label className="inline-flex items-center gap-2 text-[#55444E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="accent-[#E60073] w-4 h-4 rounded"
                  />
                  <span>সেশন চালু রাখুন</span>
                </label>
                <span className="text-[#7D6874]">Custom Claims সুরক্ষিত</span>
              </div>

              {error && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_16px_rgba(230,0,115,0.28)] inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{submitting ? 'যাচাই হচ্ছে...' : 'অ্যাডমিন প্যানেলে প্রবেশ করুন'}</span>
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
              onClick={handleGoogleAdminLogin}
              className="w-full min-h-[44px] rounded-xl border border-[#EAD0DE] bg-white hover:bg-[#FFF5FA] text-sm font-semibold text-[#1D1219] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>Google দিয়ে অ্যাডমিন লগইন</span>
            </button>
          </div>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6E5966] hover:text-[#E60073] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ইউজার অ্যাপে ফিরে যান</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
