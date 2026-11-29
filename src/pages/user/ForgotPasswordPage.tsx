import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';
import { FirebaseSetupBanner } from '../../components/common/FirebaseSetupBanner';
import { authService, mapAuthError } from '../../services/authService';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorText, setErrorText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');
    setSubmitting(true);
    try {
      await authService.sendPasswordReset(email);
      setSent(true);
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
                পাসওয়ার্ড রিসেট করুন
              </h1>
              <p className="text-sm text-[#665560] mt-1">
                আপনার নিবন্ধিত ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হবে
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#F3D8E6] rounded-3xl p-6 sm:p-7 shadow-[0_12px_36px_rgba(230,0,115,0.08)]">
            {sent ? (
              <div className="text-center space-y-4 py-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1D1219]">রিসেট লিংক পাঠানো হয়েছে</h2>
                  <p className="text-xs sm:text-sm text-[#665560] mt-1 leading-relaxed">
                    <span className="font-mono font-semibold text-[#1D1219]">{email}</span> ইনবক্স
                    অথবা স্প্যাম ফোল্ডার যাচাই করে নতুন পাসওয়ার্ড সেট করুন।
                  </p>
                </div>
                <Link
                  to="/login"
                  className="w-full min-h-[44px] rounded-xl brand-gradient text-white text-sm font-bold inline-flex items-center justify-center"
                >
                  লগইন পেজে ফিরে যান
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-[#523E49]">
                    ইমেইল ঠিকানা
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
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
                  className="w-full min-h-[46px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'পাঠানো হচ্ছে...' : 'রিসেট লিংক পাঠান'}</span>
                </button>
              </form>
            )}
          </div>

          <div className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#665560] hover:text-[#E60073]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>লগইন পেজে ফিরে যান</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
