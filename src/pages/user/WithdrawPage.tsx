import { useEffect, useState } from 'react';
import { CheckCircle2, Info, Loader2, ShieldCheck } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { StatusLabel } from '../../components/common/StatusLabel';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { functionsService } from '../../services/functionsService';
import type { MobileWalletMethod } from '../../types';
import { cn } from '../../utils/cn';
import {
  createIdempotencyKey,
  formatTaka,
  isValidMobileWalletAccount,
} from '../../utils/format';

const WITHDRAW_METHODS: Array<{ id: MobileWalletMethod; label: string; hint: string }> = [
  { id: 'bKash', label: 'bKash', hint: '১১ সংখ্যার পার্সোনাল নম্বর' },
  { id: 'Nagad', label: 'Nagad', hint: '১১ সংখ্যার পার্সোনাল নম্বর' },
  { id: 'Rocket', label: 'Rocket', hint: '১১ বা ১২ সংখ্যার নম্বর' },
];

export function WithdrawPage() {
  const { profile, wallet, withdrawals, platformSettings } = useAppState();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [method, setMethod] = useState<MobileWalletMethod>('bKash');
  const [accountNumber, setAccountNumber] = useState('');
  const [amount, setAmount] = useState(String(platformSettings.minWithdrawAmount || 200));
  const [errorText, setErrorText] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [pendingIdempotencyKey, setPendingIdempotencyKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Prefill account number from verified user profile phone once available
  useEffect(() => {
    if (isAuthenticated && profile.phone && !accountNumber) {
      setAccountNumber(profile.phone.replace(/[\s-]/g, ''));
    } else if (!isAuthenticated && !accountNumber) {
      setAccountNumber('01712458932');
    }
  }, [isAuthenticated, profile.phone, accountNumber]);

  const numericAmount = Number(amount) || 0;
  const fee = Number(((numericAmount * platformSettings.withdrawFeePercent) / 100).toFixed(2));
  const netReceivable = Math.max(0, Number((numericAmount - fee).toFixed(2)));
  const selectedMethodEnabled = platformSettings.methodsEnabled[method] !== false;

  const userWithdrawals = isAuthenticated
    ? withdrawals
    : withdrawals.filter((w) => w.userId === profile.id || w.id === 'WDR-7824');

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    if (!selectedMethodEnabled) {
      setErrorText(`${method} পেমেন্ট মাধ্যমটি বর্তমানে অ্যাডমিন দ্বারা বন্ধ রাখা হয়েছে।`);
      return;
    }

    const cleanedAccount = accountNumber.replace(/[\s-]/g, '');
    if (!isValidMobileWalletAccount(method, cleanedAccount)) {
      setErrorText(
        method === 'Rocket'
          ? 'সঠিক ১১ অথবা ১২ সংখ্যার রকেট অ্যাকাউন্ট নম্বর দিন।'
          : 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
      );
      return;
    }

    if (numericAmount < platformSettings.minWithdrawAmount) {
      setErrorText(
        `ন্যূনতম উইথড্র পরিমাণ ${formatTaka(platformSettings.minWithdrawAmount, false)}।`
      );
      return;
    }

    if (numericAmount > platformSettings.maxWithdrawAmount) {
      setErrorText(
        `সর্বোচ্চ উইথড্র পরিমাণ ${formatTaka(platformSettings.maxWithdrawAmount, false)}।`
      );
      return;
    }

    if (numericAmount > wallet.availableBalance) {
      setErrorText('আপনার ওয়ালেটে পর্যাপ্ত উপলব্ধ ব্যালেন্স নেই।');
      return;
    }

    if (!isAuthenticated) {
      showToast({
        title: 'উইথড্র রিকোয়েস্ট পাঠাতে প্রথমে লগইন করুন',
        variant: 'info',
      });
      return;
    }

    // Generate one idempotency key per review confirmation so retries cannot duplicate
    setPendingIdempotencyKey(createIdempotencyKey('wdr'));
    setReviewOpen(true);
  };

  const handleConfirmWithdraw = async () => {
    if (submitting || !pendingIdempotencyKey) return;
    setSubmitting(true);
    setErrorText('');
    try {
      const cleanedAccount = accountNumber.replace(/[\s-]/g, '');
      const res = await functionsService.requestWithdrawal({
        method,
        accountNumber: cleanedAccount,
        amount: numericAmount,
        idempotencyKey: pendingIdempotencyKey,
      });
      setReviewOpen(false);
      setPendingIdempotencyKey('');
      showToast({
        title: 'উইথড্র রিকোয়েস্ট সফলভাবে জমা হয়েছে',
        description: res.message,
        variant: 'success',
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'নিরাপত্তার কারণে উইথড্র শুধুমাত্র ডিপ্লয় করা Firebase Cloud Functions-এ প্রসেস হয়।';
      setErrorText(message);
      setReviewOpen(false);
      showToast({
        title: 'উইথড্র রিকোয়েস্ট সম্পন্ন হয়নি',
        description: message,
        variant: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="উইথড্র করুন"
        subtitle="বিকাশ, নগদ অথবা রকেটে উত্তোলন রিকোয়েস্ট জমা দিন"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Withdraw Form */}
          <form
            onSubmit={handleOpenReview}
            className="lg:col-span-7 bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4"
          >
            <div className="bg-[#FFEBF4] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#5E4A56]">উত্তোলনযোগ্য ব্যালেন্স</p>
                <p className="text-2xl font-extrabold text-[#1D1219] tabular-nums font-[var(--font-display)]">
                  {formatTaka(wallet.availableBalance)}
                </p>
                {wallet.pendingWithdrawalAmount > 0 && (
                  <p className="text-[11px] text-[#E60073] font-semibold mt-0.5 tabular-nums">
                    রিজার্ভ (পেন্ডিং): {formatTaka(wallet.pendingWithdrawalAmount)}
                  </p>
                )}
              </div>
              <p className="text-xs text-[#665560] text-right tabular-nums">
                ন্যূনতম {formatTaka(platformSettings.minWithdrawAmount, false)}
                <br />
                সর্বোচ্চ {formatTaka(platformSettings.maxWithdrawAmount, false)}
                <br />
                সার্ভিস ফি {platformSettings.withdrawFeePercent}%
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#523E49]">পেমেন্ট মাধ্যম</label>
              <div className="grid grid-cols-3 gap-2.5">
                {WITHDRAW_METHODS.map((item) => {
                  const active = method === item.id;
                  const enabled = platformSettings.methodsEnabled[item.id] !== false;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setMethod(item.id)}
                      className={cn(
                        'py-3 px-2 rounded-xl border text-center transition-all disabled:opacity-45 disabled:cursor-not-allowed',
                        active
                          ? 'border-[#E60073] bg-[#FFF0F7] text-[#E60073]'
                          : 'border-[#EAD0DE] bg-white text-[#55444E] hover:border-[#E60073]/50'
                      )}
                    >
                      <p className="text-sm font-bold">{item.label}</p>
                      <p className="text-[10px] opacity-80 mt-0.5 truncate">
                        {enabled ? item.hint : 'বন্ধ আছে'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="withdraw-phone" className="block text-xs font-semibold text-[#523E49]">
                {method} অ্যাকাউন্ট নম্বর
              </label>
              <input
                id="withdraw-phone"
                type="tel"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={method === 'Rocket' ? '017XXXXXXXX বা ১২ সংখ্যা' : '017XXXXXXXX'}
                className="w-full h-11 px-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono focus:outline-none focus:border-[#E60073] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="withdraw-amount" className="block text-xs font-semibold text-[#523E49]">
                উত্তোলনের পরিমাণ (৳)
              </label>
              <input
                id="withdraw-amount"
                type="number"
                min={platformSettings.minWithdrawAmount}
                max={platformSettings.maxWithdrawAmount}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-base font-bold tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
              />
            </div>

            {/* Fee Breakdown */}
            <div className="bg-[#FDF9FB] border border-[#F3DCE8] rounded-xl p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#665560]">
                <span>উত্তোলন পরিমাণ</span>
                <span className="font-semibold tabular-nums">{formatTaka(numericAmount)}</span>
              </div>
              <div className="flex justify-between text-[#665560]">
                <span>সার্ভিস ফি ({platformSettings.withdrawFeePercent}%)</span>
                <span className="font-semibold tabular-nums">- {formatTaka(fee)}</span>
              </div>
              <div className="pt-1.5 border-t border-[#F0D6E4] flex justify-between text-sm font-bold text-[#1D1219]">
                <span>প্রাপ্ত পরিমাণ (Net)</span>
                <span className="text-[#E60073] tabular-nums">{formatTaka(netReceivable)}</span>
              </div>
            </div>

            {errorText && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                {errorText}
              </p>
            )}

            <div className="flex items-start gap-2.5 bg-[#FFF5FA] border border-[#F4D0E2] rounded-xl p-3 text-xs text-[#5E4A56]">
              <Info className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
              <span>
                রিকোয়েস্ট জমা দিলে নির্ধারিত পরিমাণ নিরাপদে রিজার্ভ হবে। অ্যাডমিন যাচাই ও পেমেন্ট নিশ্চিত করলে স্ট্যাটাস &ldquo;পরিশোধিত&rdquo; হবে এবং কোনো কারণে বাতিল হলে সম্পূর্ণ টাকা মূল ব্যালেন্সে রিফান্ড হবে।
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_16px_rgba(230,0,115,0.26)] disabled:opacity-60"
            >
              তথ্য রিভিউ করুন ও এগিয়ে যান
            </button>
          </form>

          {/* Recent Withdrawal History */}
          <section className="lg:col-span-5 bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1D1219]">সাম্প্রতিক উইথড্র তালিকা</h2>
              <ShieldCheck className="w-4 h-4 text-[#E60073]" />
            </div>

            {userWithdrawals.length === 0 ? (
              <EmptyState
                title="কোনো উইথড্র রিকোয়েস্ট নেই"
                description="আপনি উইথড্র রিকোয়েস্ট জমা দিলে এখানে তার রিয়েল-টাইম স্ট্যাটাস দেখা যাবে।"
              />
            ) : (
              <div className="space-y-3">
                {userWithdrawals.map((req) => (
                  <div
                    key={req.id}
                    className="border border-[#F3DFE9] rounded-2xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1D1219]">
                          {req.method} ·{' '}
                          <span className="font-mono text-xs">{req.accountNumber}</span>
                        </p>
                        <p className="text-xs text-[#7A6873] mt-0.5 tabular-nums">
                          {req.id.slice(0, 16)} · {req.requestedAt}
                        </p>
                        <p className="text-[11px] text-[#665560] mt-0.5 tabular-nums">
                          নেট প্রাপ্তি: {formatTaka(req.netAmount)} (ফি {formatTaka(req.fee)})
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-0.5">
                        <p className="text-sm font-extrabold text-[#1D1219] tabular-nums">
                          {formatTaka(req.amount)}
                        </p>
                        <StatusLabel
                          status={req.status}
                          label={
                            req.status === 'paid'
                              ? 'পরিশোধিত'
                              : req.status === 'approved'
                                ? 'অনুমোদিত'
                                : req.status === 'pending'
                                  ? 'অপেক্ষমাণ'
                                  : 'বাতিল ও রিফান্ড'
                          }
                        />
                      </div>
                    </div>

                    {req.transactionReference && (
                      <p className="text-[11px] font-mono text-[#15803D] bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1">
                        পেমেন্ট TrxID: {req.transactionReference}
                      </p>
                    )}
                    {req.note && (
                      <p className="text-[11px] text-[#665560] bg-[#FDF7FA] border border-[#F3DCE8] rounded-lg px-2.5 py-1">
                        নোট: {req.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Review Withdrawal Details Modal */}
      <Modal
        open={reviewOpen}
        onClose={() => !submitting && setReviewOpen(false)}
        title="উইথড্র তথ্য যাচাই করুন"
        subtitle="নিশ্চিত করার আগে অ্যাকাউন্ট নম্বর ও টাকার পরিমাণ ভালোভাবে মিলিয়ে নিন"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="bg-[#FFF5FA] border border-[#F3D8E6] rounded-2xl p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#665560]">পেমেন্ট মাধ্যম</span>
              <span className="font-bold text-[#1D1219]">{method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#665560]">অ্যাকাউন্ট নম্বর</span>
              <span className="font-mono font-bold text-[#1D1219]">
                {accountNumber.replace(/[\s-]/g, '')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#665560]">উত্তোলন পরিমাণ</span>
              <span className="font-bold tabular-nums text-[#1D1219]">
                {formatTaka(numericAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#665560]">
                সার্ভিস ফি ({platformSettings.withdrawFeePercent}%)
              </span>
              <span className="font-semibold tabular-nums text-[#665560]">
                - {formatTaka(fee)}
              </span>
            </div>
            <div className="pt-2 border-t border-[#F0CCE0] flex justify-between text-base font-extrabold">
              <span className="text-[#1D1219]">আপনি পাবেন</span>
              <span className="text-[#E60073] tabular-nums">{formatTaka(netReceivable)}</span>
            </div>
          </div>

          <p className="text-xs text-[#665560] leading-relaxed">
            কনফার্ম করলে {formatTaka(numericAmount)} আপনার অ্যাভেইলেবল ব্যালেন্স থেকে রিজার্ভ হয়ে পেন্ডিং তালিকায় যুক্ত হবে।
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setReviewOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-[#EAD0DE] text-xs font-semibold text-[#54414C]"
            >
              সংশোধন করুন
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmWithdraw}
              className="px-5 py-2.5 rounded-xl brand-gradient hover:brightness-105 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>জমা হচ্ছে...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>কনফার্ম ও জমা দিন</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
