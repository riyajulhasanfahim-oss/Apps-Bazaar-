import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Info,
  Loader2,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusLabel } from '../../components/common/StatusLabel';
import { PinkWalletIcon } from '../../components/user/QuickActionIcons';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { functionsService } from '../../services/functionsService';
import type { ActivityRecord, MobileWalletMethod } from '../../types';
import { cn } from '../../utils/cn';
import { createIdempotencyKey, formatSignedTaka, formatTaka } from '../../utils/format';

const DEPOSIT_METHODS: Array<{ id: MobileWalletMethod; label: string; hint: string }> = [
  { id: 'bKash', label: 'bKash', hint: 'পার্সোনাল / মার্চেন্ট' },
  { id: 'Nagad', label: 'Nagad', hint: 'পার্সোনাল / মার্চেন্ট' },
  { id: 'Rocket', label: 'Rocket', hint: 'ডিবিবিএল রকেট' },
];

const PRESET_AMOUNTS = [100, 300, 500, 1000];

type LedgerTab = 'all' | 'earnings' | 'deposits' | 'withdrawals';

const TYPE_LABELS: Record<ActivityRecord['category'], string> = {
  ad_view: 'বিজ্ঞাপন আয়',
  survey: 'সার্ভে আয়',
  bonus: 'দৈনিক বোনাস',
  referral: 'রেফারেল বোনাস',
  withdraw: 'উইথড্র',
  deposit: 'ডিপোজিট',
};

export function WalletPage() {
  const { profile, wallet, activities, depositRequests, platformSettings } = useAppState();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [method, setMethod] = useState<MobileWalletMethod>('bKash');
  const [amount, setAmount] = useState('500');
  const [trxId, setTrxId] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [activeTab, setActiveTab] = useState<LedgerTab>('all');

  const filteredLedger = useMemo(() => {
    if (activeTab === 'earnings') {
      return activities.filter(
        (a) =>
          a.category === 'ad_view' ||
          a.category === 'survey' ||
          a.category === 'bonus' ||
          a.category === 'referral'
      );
    }
    if (activeTab === 'deposits') {
      return activities.filter((a) => a.category === 'deposit');
    }
    if (activeTab === 'withdrawals') {
      return activities.filter((a) => a.category === 'withdraw');
    }
    return activities;
  }, [activities, activeTab]);

  const handleSubmitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 50 || numeric > 100000) {
      setFormError('সঠিক ডিপোজিট পরিমাণ লিখুন (ন্যূনতম ৳50 থেকে সর্বোচ্চ ৳100,000)।');
      return;
    }
    const cleanTrx = trxId.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{6,64}$/.test(cleanTrx)) {
      setFormError('সঠিক পেমেন্ট ট্রানজ্যাকশন আইডি (TrxID) লিখুন (কমপক্ষে ৬ অক্ষরের ইংরেজি/সংখ্যা)।');
      return;
    }
    const cleanRef = paymentReference.trim();
    if (cleanRef.length < 3) {
      setFormError('প্রেরকের মোবাইল নম্বর অথবা পেমেন্ট রেফারেন্স লিখুন।');
      return;
    }

    if (!isAuthenticated) {
      showToast({
        title: 'ডিপোজিট রিকোয়েস্ট জমা দিতে প্রথমে লগইন করুন',
        variant: 'info',
      });
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = createIdempotencyKey('dep');
      const res = await functionsService.submitDepositRequest({
        method,
        amount: numeric,
        paymentTransactionId: cleanTrx,
        paymentReference: cleanRef,
        idempotencyKey,
      });
      showToast({
        title: 'ডিপোজিট রিকোয়েস্ট জমা হয়েছে (যাচাইয়ের অপেক্ষায়)',
        description: res.message,
        variant: 'success',
      });
      setTrxId('');
      setPaymentReference('');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ডিপোজিট রিকোয়েস্ট জমা দেওয়া যায়নি। Cloud Functions ডিপ্লয় করা আছে কিনা যাচাই করুন।';
      setFormError(msg);
      showToast({
        title: 'ডিপোজিট রিকোয়েস্ট সম্পন্ন হয়নি',
        description: msg,
        variant: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="ওয়ালেট ও অ্যাড ফান্ডস"
        subtitle="ব্যালেন্স, ডিপোজিট রিকোয়েস্ট ও সম্পূর্ণ লেনদেন ইতিহাস"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Wallet Balance Card */}
        <section className="bg-white border border-[#F3D8E6] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <PinkWalletIcon className="w-14 h-14 shrink-0" />
              <div>
                <p className="text-xs font-medium text-[#665560]">বর্তমান উপলব্ধ ব্যালেন্স</p>
                <p className="text-3xl font-extrabold text-[#1D1219] tabular-nums font-[var(--font-display)] mt-0.5">
                  {formatTaka(wallet.availableBalance)}
                </p>
                <p className="text-xs text-[#7A6873] mt-0.5">
                  অ্যাকাউন্ট আইডি: <span className="font-mono">{profile.id.slice(0, 12)}</span>
                </p>
              </div>
            </div>

            <Link
              to="/withdraw"
              className="brand-gradient hover:brightness-105 text-white font-semibold text-sm px-5 min-h-[44px] rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>উইথড্র পেজে যান</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#FFEBF4] rounded-2xl p-3 text-center">
            <div className="bg-white/80 rounded-xl py-2.5 px-2">
              <p className="text-[11px] sm:text-xs text-[#5E4A56]">মোট আয়</p>
              <p className="text-sm sm:text-base font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                {formatTaka(wallet.totalEarnings)}
              </p>
            </div>
            <div className="bg-white/80 rounded-xl py-2.5 px-2">
              <p className="text-[11px] sm:text-xs text-[#5E4A56]">মোট উইথড্র</p>
              <p className="text-sm sm:text-base font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                {formatTaka(wallet.totalWithdrawals)}
              </p>
            </div>
            <div className="bg-white/80 rounded-xl py-2.5 px-2">
              <p className="text-[11px] sm:text-xs text-[#5E4A56]">পেন্ডিং উইথড্র</p>
              <p className="text-sm sm:text-base font-extrabold text-[#E60073] tabular-nums mt-0.5">
                {formatTaka(wallet.pendingWithdrawalAmount)}
              </p>
            </div>
            <div className="bg-white/80 rounded-xl py-2.5 px-2">
              <p className="text-[11px] sm:text-xs text-[#5E4A56]">মোট ডিপোজিট</p>
              <p className="text-sm sm:text-base font-extrabold text-[#15803D] tabular-nums mt-0.5">
                {formatTaka(wallet.totalDeposits ?? 0)}
              </p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Deposit Request Form */}
          <form
            onSubmit={handleSubmitDeposit}
            className="lg:col-span-6 bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#E60073]" />
                <span>অ্যাড ফান্ডস (ডিপোজিট রিকোয়েস্ট)</span>
              </h2>
              <span className="text-xs font-semibold text-[#E60073]">অ্যাডমিন যাচাইকৃত</span>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#523E49]">
                পেমেন্ট মেথড নির্বাচন করুন
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {DEPOSIT_METHODS.map((item) => {
                  const active = method === item.id;
                  const enabled = platformSettings.methodsEnabled[item.id] !== false;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setMethod(item.id)}
                      className={cn(
                        'py-2.5 px-2 rounded-xl border text-center transition-all disabled:opacity-45 disabled:cursor-not-allowed',
                        active
                          ? 'border-[#E60073] bg-[#FFF0F7] text-[#E60073]'
                          : 'border-[#EAD0DE] bg-white text-[#55444E] hover:border-[#E60073]/40'
                      )}
                    >
                      <p className="text-sm font-bold">{item.label}</p>
                      <p className="text-[10px] opacity-80 mt-0.5 truncate">
                        {enabled ? item.hint : 'সাময়িক বন্ধ'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="add-fund-amount" className="block text-xs font-semibold text-[#523E49]">
                ডিপোজিট পরিমাণ (৳)
              </label>
              <input
                id="add-fund-amount"
                type="number"
                min={50}
                max={100000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-base font-bold tabular-nums focus:outline-none focus:border-[#E60073] focus:bg-white"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {PRESET_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(String(val))}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors tabular-nums',
                      amount === String(val)
                        ? 'border-[#E60073] bg-[#FFEBF4] text-[#E60073]'
                        : 'border-[#EAD0DE] text-[#55444E] hover:bg-[#FFF5FA]'
                    )}
                  >
                    ৳{val}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="trx-id" className="block text-xs font-semibold text-[#523E49]">
                  পেমেন্ট ট্রানজ্যাকশন আইডি (TrxID)
                </label>
                <input
                  id="trx-id"
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="যেমন: 9K7M2P4X8Q"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm font-mono uppercase focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="payment-ref" className="block text-xs font-semibold text-[#523E49]">
                  প্রেরক নম্বর / পেমেন্ট রেফারেন্স
                </label>
                <input
                  id="payment-ref"
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="যেমন: 017XXXXXXXX"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="flex items-start gap-2.5 bg-[#FFF5FA] border border-[#F4D0E2] rounded-xl p-3 text-xs text-[#5E4A56]">
              <Info className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
              <span>
                নিরাপত্তার স্বার্থে ট্রানজ্যাকশন আইডি জমা দিলেই ব্যালেন্স স্বয়ংক্রিয়ভাবে যুক্ত হয় না। অ্যাডমিন বা পেমেন্ট গেটওয়ে যাচাই সম্পন্ন হলে কেবল একবারই ওয়ালেটে ক্রেডিট হবে।
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_16px_rgba(230,0,115,0.24)] inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>জমা হচ্ছে...</span>
                </>
              ) : (
                <span>ডিপোজিট রিকোয়েস্ট জমা দিন</span>
              )}
            </button>
          </form>

          {/* Deposit Request Statuses */}
          <section className="lg:col-span-6 bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#E60073]" />
                <span>ডিপোজিট রিকোয়েস্ট স্ট্যাটাস</span>
              </h2>
              <span className="text-xs text-[#7A6873] tabular-nums">
                {depositRequests.length} টি রিকোয়েস্ট
              </span>
            </div>

            {depositRequests.length === 0 ? (
              <EmptyState
                title="কোনো ডিপোজিট রিকোয়েস্ট নেই"
                description="আপনি bKash, Nagad বা Rocket ডিপোজিট রিকোয়েস্ট জমা দিলে এখানে তার লাইভ যাচাই স্ট্যাটাস দেখা যাবে।"
              />
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {depositRequests.map((dep) => (
                  <div
                    key={dep.id}
                    className="border border-[#F3DFE9] rounded-2xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1D1219] flex items-center gap-1.5">
                          <ArrowDownLeft className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                          <span>{dep.method}</span>
                          <span className="text-xs font-mono text-[#7A6873]">
                            · {dep.paymentTransactionId}
                          </span>
                        </p>
                        <p className="text-xs text-[#665560] mt-0.5 truncate">
                          রেফারেন্স: {dep.paymentReference} · {dep.requestedAt}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-0.5">
                        <p className="text-sm font-extrabold text-[#1D1219] tabular-nums">
                          {formatTaka(dep.amount)}
                        </p>
                        <StatusLabel
                          status={dep.status}
                          label={
                            dep.status === 'approved'
                              ? 'অনুমোদিত'
                              : dep.status === 'pending'
                                ? 'যাচাই চলছে'
                                : 'বাতিল'
                          }
                        />
                      </div>
                    </div>
                    {dep.adminNote && (
                      <p className="text-[11px] text-[#665560] bg-[#FDF7FA] border border-[#F3DCE8] rounded-lg px-2.5 py-1.5">
                        অ্যাডমিন নোট: {dep.adminNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Complete Tabbed Financial Transaction History */}
        <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E60073]" />
              <h2 className="text-base font-bold text-[#1D1219]">সম্পূর্ণ লেনদেন ইতিহাস</h2>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'সব লেনদেন' },
                  { id: 'earnings', label: 'আয়' },
                  { id: 'deposits', label: 'ডিপোজিট' },
                  { id: 'withdrawals', label: 'উইথড্র' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors',
                    activeTab === tab.id
                      ? 'border-[#E60073] bg-[#E60073] text-white'
                      : 'border-[#EAD0DE] bg-white text-[#55444E] hover:bg-[#FFF5FA]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredLedger.length === 0 ? (
            <EmptyState
              title="এই ক্যাটাগরিতে কোনো লেনদেন পাওয়া যায়নি"
              description="বিজ্ঞাপন, সার্ভে, বোনাস, ডিপোজিট অথবা উইথড্র সম্পন্ন হলে এখানে বিস্তারিত লেনদেন যুক্ত হবে।"
            />
          ) : (
            <div className="space-y-2.5">
              {filteredLedger.map((tx) => (
                <div
                  key={tx.id}
                  className="border border-[#F3DFE9] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:border-[#F0B8D4] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-[#E60073] bg-[#FFEBF4] px-2 py-0.5 rounded-md">
                        {TYPE_LABELS[tx.category] || tx.category}
                      </span>
                      <span className="font-mono text-[11px] text-[#7A6873]">
                        ID: {tx.id.slice(0, 14)}
                      </span>
                      {tx.reference && (
                        <span className="font-mono text-[11px] text-[#8A7582]">
                          Ref: {tx.reference}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#1D1219]">{tx.title}</p>
                    {tx.description && (
                      <p className="text-xs text-[#665560] leading-relaxed">{tx.description}</p>
                    )}
                    <p className="text-[11px] text-[#8A7582] tabular-nums">{tx.timestamp}</p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F6E4EE]">
                    <p
                      className={cn(
                        'text-base font-extrabold tabular-nums whitespace-nowrap',
                        tx.isCredit ? 'text-[#15803D]' : 'text-[#BE123C]'
                      )}
                    >
                      {formatSignedTaka(tx.amount, tx.isCredit)}
                    </p>
                    <StatusLabel
                      status={tx.status}
                      label={
                        tx.status === 'completed'
                          ? 'সম্পন্ন'
                          : tx.status === 'pending'
                            ? 'অপেক্ষমাণ'
                            : 'বাতিল'
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
