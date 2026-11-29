import { useMemo } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  History,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminData } from '../../hooks/useAdminData';
import { formatTaka } from '../../utils/format';

const TX_TYPE_BN: Record<string, string> = {
  ad_view: 'বিজ্ঞাপন দেখা',
  survey: 'সার্ভে',
  bonus: 'বোনাস',
  referral: 'রেফারেল',
  withdraw: 'উইথড্র',
  deposit: 'ডিপোজিট',
};

export function AdminDashboardPage() {
  const { loading, stats, ads, withdrawals, depositRequests, transactions, adminLogs } =
    useAdminData();

  const pendingWithdrawals = useMemo(
    () => withdrawals.filter((w) => w.status === 'pending'),
    [withdrawals]
  );

  const pendingDeposits = useMemo(
    () => depositRequests.filter((d) => d.status === 'pending'),
    [depositRequests]
  );

  // Compute real 7-day transaction volume directly from Firestore transactions
  const last7DaysVolume = useMemo(() => {
    const now = new Date();
    const buckets: Array<{ key: string; label: string; amount: number; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = d.toLocaleDateString('bn-BD', { weekday: 'short' });
      buckets.push({ key, label, amount: 0, count: 0 });
    }
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    transactions.forEach((tx) => {
      if (!tx.createdAtMs) return;
      const d = new Date(tx.createdAtMs);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.amount += tx.amount;
        bucket.count += 1;
      }
    });
    return buckets;
  }, [transactions]);

  const maxDailyAmount = Math.max(1, ...last7DaysVolume.map((b) => b.amount));
  const hasAnyDailyActivity = last7DaysVolume.some((b) => b.count > 0);

  return (
    <div className="space-y-6">
      {/* 8 Real-Time KPI Stat Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminMetricCard
          label="মোট ব্যবহারকারী"
          value={stats.totalUsers.toLocaleString('en-US')}
          deltaText="নিবন্ধিত Firestore অ্যাকাউন্ট"
          icon={<Users className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="সক্রিয় ব্যবহারকারী"
          value={stats.activeUsers.toLocaleString('en-US')}
          deltaText={
            stats.totalUsers > 0
              ? `মোট ব্যবহারকারীর ${Math.round((stats.activeUsers / stats.totalUsers) * 100)}%`
              : 'এখনো কোনো ব্যবহারকারী নিবন্ধিত হয়নি'
          }
          icon={<UserCheck className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="ব্লকড ব্যবহারকারী"
          value={stats.blockedUsers.toLocaleString('en-US')}
          deltaText="স্থগিতকৃত অ্যাকাউন্ট"
          icon={<UserX className="w-5 h-5" />}
          accentTone="rose"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট বিজ্ঞাপন ভিউ"
          value={stats.totalAdViews.toLocaleString('en-US')}
          deltaText={`${ads.filter((a) => a.status === 'active').length} টি সক্রিয় ক্যাম্পেইন`}
          icon={<Eye className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট ব্যবহারকারী আয়"
          value={formatTaka(stats.totalEarnings)}
          deltaText="যাচাইকৃত ওয়ালেট উপার্জন"
          icon={<TrendingUp className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="অপেক্ষমাণ উইথড্র"
          value={formatTaka(stats.pendingWithdrawalsAmount)}
          deltaText={`${stats.pendingWithdrawalsCount} টি অনুরোধ পর্যালোচনার অপেক্ষায়`}
          icon={<Clock className="w-5 h-5" />}
          accentTone="amber"
          loading={loading}
        />
        <AdminMetricCard
          label="সম্পন্ন উইথড্র"
          value={formatTaka(stats.completedWithdrawalsAmount)}
          deltaText={`${stats.completedWithdrawalsCount} টি অনুমোদিত / পরিশোধিত`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট রেফারেল রিওয়ার্ড"
          value={formatTaka(stats.totalReferralRewards)}
          deltaText={`অপেক্ষমাণ ডিপোজিট: ${stats.pendingDepositsCount} টি`}
          icon={<Award className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
      </section>

      {/* Pending Deposits Alert Strip if any pending */}
      {pendingDeposits.length > 0 && (
        <div className="bg-[#FFF4F9] border border-[#F2BFD8] rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E60073] text-white flex items-center justify-center shrink-0">
              <ArrowDownToLine className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm text-[#1D1219] font-semibold">
              {pendingDeposits.length} টি ডিপোজিট অনুরোধ ({formatTaka(stats.pendingDepositsAmount)})
              যাচাইকরণের অপেক্ষায় রয়েছে।
            </p>
          </div>
          <Link
            to="/admin/deposits"
            className="px-3.5 py-2 rounded-xl bg-[#E60073] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-105 whitespace-nowrap shrink-0"
          >
            <span>ডিপোজিট যাচাই করুন</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Real-Time Activity Chart + Pending Withdrawals Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1D1219]">
                গত ৭ দিনের প্ল্যাটফর্ম লেনদেনের পরিমাণ
              </h2>
              <p className="text-xs text-[#7D6874]">
                Firestore transactions সংগ্রহ থেকে লাইভ হিসাব
              </p>
            </div>
            <Link
              to="/admin/transactions"
              className="text-xs font-semibold text-[#E60073] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>সব লেনদেন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="h-48 rounded-xl bg-[#FDF7FA] animate-pulse" />
          ) : !hasAnyDailyActivity ? (
            <div className="h-48 rounded-xl bg-[#FDF9FB] border border-[#F4DCE8] flex flex-col items-center justify-center text-center p-6">
              <p className="text-sm font-semibold text-[#523E49]">
                গত ৭ দিনে কোনো লেনদেন রেকর্ড হয়নি
              </p>
              <p className="text-xs text-[#7D6874] mt-1">
                ব্যবহারকারীরা আয় বা উইথড্র করলে এই চার্ট স্বয়ংক্রিয়ভাবে আপডেট হবে।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-48 pt-4">
              {last7DaysVolume.map((item) => {
                const pct =
                  item.amount > 0 ? Math.max(14, Math.round((item.amount / maxDailyAmount) * 100)) : 6;
                return (
                  <div
                    key={item.key}
                    className="flex flex-col items-center justify-end h-full gap-1.5"
                    title={`${item.label}: ${formatTaka(item.amount)} (${item.count} টি লেনদেন)`}
                  >
                    <span className="text-[11px] font-mono text-[#6E5966] tabular-nums">
                      {item.amount > 0 ? `৳${Math.round(item.amount)}` : '0'}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-xl transition-opacity ${
                          item.amount > 0
                            ? 'brand-gradient opacity-90 hover:opacity-100'
                            : 'bg-[#F4DCE8]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#7D6874] truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="xl:col-span-5 bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1D1219]">অপেক্ষমাণ উইথড্র তালিকা</h2>
              <p className="text-xs text-[#7D6874]">
                {pendingWithdrawals.length} টি অনুরোধ পর্যালোচনার অপেক্ষায়
              </p>
            </div>
            <Link
              to="/admin/withdrawals"
              className="text-xs font-semibold text-[#E60073] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#F6E3ED]">
            {loading ? (
              <div className="space-y-3 py-2">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 rounded-xl bg-[#FDF7FA] animate-pulse" />
                ))}
              </div>
            ) : pendingWithdrawals.length === 0 ? (
              <p className="text-sm text-[#7D6874] py-8 text-center">
                বর্তমানে কোনো অপেক্ষমাণ উইথড্র অনুরোধ নেই।
              </p>
            ) : (
              pendingWithdrawals.slice(0, 5).map((req) => (
                <div
                  key={req.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1D1219] truncate">{req.userName}</p>
                    <p className="text-xs text-[#7D6874] tabular-nums">
                      {req.method} · <span className="font-mono">{req.accountNumber}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-[#1D1219] tabular-nums">
                      {formatTaka(req.amount)}
                    </p>
                    <StatusLabel status={req.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Recent Platform Transactions + Recent Admin Audit Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#F4DCE8] flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#1D1219]">সাম্প্রতিক প্ল্যাটফর্ম লেনদেন</h2>
            <Link
              to="/admin/transactions"
              className="text-xs font-semibold text-[#E60073] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>সম্পূর্ণ তালিকা</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-4">
              <TableSkeleton rows={4} cols={5} />
            </div>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-[#7D6874] py-10 text-center">
              Firestore-এ এখনো কোনো লেনদেন রেকর্ড হয়নি।
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                    <th className="py-3 px-5">লেনদেন আইডি</th>
                    <th className="py-3 px-4">ব্যবহারকারী</th>
                    <th className="py-3 px-4">ধরন</th>
                    <th className="py-3 px-4 text-right">পরিমাণ</th>
                    <th className="py-3 px-5 text-right">অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F6E3ED] text-sm">
                  {transactions.slice(0, 6).map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FFF9FC]">
                      <td className="py-3 px-5 font-mono text-xs font-semibold text-[#1D1219]">
                        {tx.id.slice(0, 14)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1D1219]">{tx.userName}</td>
                      <td className="py-3 px-4 text-xs text-[#665560]">
                        {TX_TYPE_BN[tx.type] ?? tx.type}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-bold tabular-nums ${
                          tx.isCredit ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.isCredit ? '+' : '-'}
                        {formatTaka(tx.amount)}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <StatusLabel status={tx.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="xl:col-span-4 bg-white border border-[#F0D6E4] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#E60073]" />
              <h2 className="text-base font-bold text-[#1D1219]">সাম্প্রতিক অডিট লগ</h2>
            </div>
            <Link
              to="/admin/logs"
              className="text-xs font-semibold text-[#E60073] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>সব লগ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#F6E3ED]">
            {adminLogs.length === 0 ? (
              <p className="text-xs text-[#7D6874] py-8 text-center">
                এখনো কোনো অ্যাডমিন কার্যক্রম রেকর্ড হয়নি। এই কনসোলের সকল পরিবর্তন{' '}
                <span className="font-mono">/admin_logs</span>-এ সংরক্ষিত হয়।
              </p>
            ) : (
              adminLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-3 first:pt-0 last:pb-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#E60073] capitalize">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[#8A7582] tabular-nums">{log.createdAt}</span>
                  </div>
                  <p className="text-xs text-[#1D1219] line-clamp-2">{log.details}</p>
                  <p className="text-[11px] text-[#7D6874] truncate">{log.adminEmail}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
