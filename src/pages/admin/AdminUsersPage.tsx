import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  Share2,
  ShieldBan,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import type { UserProfile } from '../../types';
import { cn } from '../../utils/cn';
import { formatTaka } from '../../utils/format';

type DetailTab = 'overview' | 'transactions' | 'referrals';

const TX_TYPE_BN: Record<string, string> = {
  ad_view: 'বিজ্ঞাপন দেখা',
  survey: 'সার্ভে',
  bonus: 'বোনাস',
  referral: 'রেফারেল',
  withdraw: 'উইথড্র',
  deposit: 'ডিপোজিট',
};

export function AdminUsersPage() {
  const { admin } = useAdminAuth();
  const { loading, users, transactions, referrals } = useAdminData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [confirmTarget, setConfirmTarget] = useState<{
    user: UserProfile;
    nextStatus: 'active' | 'suspended';
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const userTransactions = useMemo(
    () => (selectedUser ? transactions.filter((t) => t.userId === selectedUser.id) : []),
    [transactions, selectedUser]
  );

  const userReferrals = useMemo(
    () =>
      selectedUser
        ? referrals.filter(
            (r) =>
              r.referrerId === selectedUser.id ||
              (r.referrerCode && r.referrerCode === selectedUser.referralCode)
          )
        : [],
    [referrals, selectedUser]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchStatus = statusFilter === 'all' || u.status === statusFilter;
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.referralCode.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [users, search, statusFilter]);

  const activeCount = users.filter((u) => u.status === 'active').length;
  const blockedCount = users.filter((u) => u.status === 'suspended').length;

  const handleConfirmStatusChange = async () => {
    if (!confirmTarget || !admin) return;
    setSubmitting(true);
    try {
      await adminService.setUserStatus(
        { uid: admin.uid, email: admin.email },
        confirmTarget.user.id,
        confirmTarget.nextStatus,
        confirmTarget.user.name
      );
      showToast({
        title:
          confirmTarget.nextStatus === 'suspended'
            ? `${confirmTarget.user.name} ব্লক করা হয়েছে`
            : `${confirmTarget.user.name} আনব্লক করা হয়েছে`,
        description: 'অ্যাকাউন্টের অবস্থা Firestore-এ আপডেট ও admin_logs-এ রেকর্ড হয়েছে।',
        variant: confirmTarget.nextStatus === 'active' ? 'success' : 'warning',
      });
      setConfirmTarget(null);
    } catch (err) {
      showToast({
        title: 'ব্যবহারকারীর অবস্থা পরিবর্তন ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'অ্যাডমিন অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminMetricCard
          label="মোট নিবন্ধিত ব্যবহারকারী"
          value={users.length.toLocaleString('en-US')}
          icon={<Users className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="সক্রিয় ব্যবহারকারী"
          value={activeCount.toLocaleString('en-US')}
          icon={<UserCheck className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="ব্লকড ব্যবহারকারী"
          value={blockedCount.toLocaleString('en-US')}
          icon={<UserX className="w-5 h-5" />}
          accentTone="rose"
          loading={loading}
        />
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="নাম, ইমেইল, UID, ফোন নম্বর বা রেফারেল কোড দিয়ে খুঁজুন..."
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'active', label: 'সক্রিয়' },
          { value: 'suspended', label: 'ব্লকড' },
          { value: 'pending', label: 'অপেক্ষমাণ' },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="কোনো ব্যবহারকারী পাওয়া যায়নি"
          description={
            users.length === 0
              ? 'নিবন্ধিত Firebase ব্যবহারকারীরা এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।'
              : 'সার্চ টেক্সট বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
          }
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">ব্যবহারকারী ও UID</th>
                  <th className="py-3 px-4">যোগাযোগ ও নিবন্ধন</th>
                  <th className="py-3 px-4 text-right">ওয়ালেট ব্যালেন্স</th>
                  <th className="py-3 px-4 text-right">মোট আয়</th>
                  <th className="py-3 px-4 text-right">রেফারেল</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-5 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filtered.map((user) => (
                  <tr key={user.id} className="hover:bg-[#FFF9FC]">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt={user.name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-[#F0D6E4] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#FFEBF4] text-[#E60073] font-bold text-xs flex items-center justify-center shrink-0">
                            {user.avatarInitials}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-[#1D1219] truncate">{user.name}</p>
                          <p className="text-xs text-[#665560] truncate">{user.email}</p>
                          <p className="text-[11px] text-[#8A7582] font-mono truncate max-w-[180px]">
                            UID: {user.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-xs text-[#1D1219]">{user.phone || '—'}</p>
                      <p className="text-xs text-[#7D6874] tabular-nums">{user.joinedDate}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold tabular-nums text-[#1D1219]">
                      {formatTaka(user.availableBalance)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#523E49]">
                      {formatTaka(user.totalEarnings)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#523E49]">
                      {user.totalReferrals}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusLabel status={user.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserId(user.id);
                            setDetailTab('overview');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#EAD0DE] text-xs font-semibold text-[#54414C] hover:border-[#E60073] hover:text-[#E60073] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>প্রোফাইল</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({
                              user,
                              nextStatus: user.status === 'suspended' ? 'active' : 'suspended',
                            })
                          }
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap',
                            user.status === 'suspended'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          )}
                        >
                          {user.status === 'suspended' ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>আনব্লক</span>
                            </>
                          ) : (
                            <>
                              <ShieldBan className="w-3.5 h-3.5" />
                              <span>ব্লক</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Full Profile, Wallet, Transactions & Referrals Modal */}
      <Modal
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUserId(null)}
        title={selectedUser?.name ?? ''}
        subtitle={selectedUser ? `${selectedUser.email} · UID: ${selectedUser.id}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {selectedUser && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="inline-flex items-center gap-1 p-1 bg-[#FDF3F8] border border-[#F3DCE8] rounded-xl overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'overview', label: 'প্রোফাইল ও ওয়ালেট', icon: Wallet },
                    {
                      id: 'transactions',
                      label: `লেনদেন (${userTransactions.length})`,
                      icon: ArrowLeftRight,
                    },
                    {
                      id: 'referrals',
                      label: `রেফারেল (${userReferrals.length})`,
                      icon: Share2,
                    },
                  ] as const
                ).map((tab) => {
                  const TabIcon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
                        detailTab === tab.id
                          ? 'bg-[#E60073] text-white'
                          : 'text-[#665560] hover:text-[#1D1219]'
                      )}
                    >
                      <TabIcon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
              <StatusLabel status={selectedUser.status} />
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#FDF7FA] rounded-xl p-3.5 border border-[#F3DCE8]">
                    <p className="text-[11px] font-semibold text-[#7D6874]">ব্যবহারযোগ্য ব্যালেন্স</p>
                    <p className="text-base font-extrabold text-[#E60073] tabular-nums mt-0.5">
                      {formatTaka(selectedUser.availableBalance)}
                    </p>
                  </div>
                  <div className="bg-[#FDF7FA] rounded-xl p-3.5 border border-[#F3DCE8]">
                    <p className="text-[11px] font-semibold text-[#7D6874]">মোট আয়</p>
                    <p className="text-base font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                      {formatTaka(selectedUser.totalEarnings)}
                    </p>
                  </div>
                  <div className="bg-[#FDF7FA] rounded-xl p-3.5 border border-[#F3DCE8]">
                    <p className="text-[11px] font-semibold text-[#7D6874]">মোট উইথড্র</p>
                    <p className="text-base font-extrabold text-[#1D1219] tabular-nums mt-0.5">
                      {formatTaka(selectedUser.totalWithdrawals ?? 0)}
                    </p>
                  </div>
                  <div className="bg-[#FDF7FA] rounded-xl p-3.5 border border-[#F3DCE8]">
                    <p className="text-[11px] font-semibold text-[#7D6874]">অপেক্ষমাণ পেআউট</p>
                    <p className="text-base font-extrabold text-amber-700 tabular-nums mt-0.5">
                      {formatTaka(selectedUser.pendingWithdrawalAmount ?? 0)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border-t border-[#F4DCE8] pt-4">
                  <div>
                    <p className="text-xs text-[#7D6874]">মোবাইল নম্বর</p>
                    <p className="font-mono font-semibold text-[#1D1219] mt-0.5">
                      {selectedUser.phone || 'দেওয়া হয়নি'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#7D6874]">জেলা</p>
                    <p className="font-semibold text-[#1D1219] mt-0.5">{selectedUser.district}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#7D6874]">রেফারেল কোড</p>
                    <p className="font-mono font-semibold text-[#E60073] mt-0.5">
                      {selectedUser.referralCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#7D6874]">রেফারকারী</p>
                    <p className="font-mono font-semibold text-[#1D1219] mt-0.5">
                      {selectedUser.referredBy || 'সরাসরি নিবন্ধন'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#7D6874]">নিবন্ধনের তারিখ</p>
                    <p className="font-semibold text-[#1D1219] tabular-nums mt-0.5">
                      {selectedUser.joinedDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#7D6874]">আজকের দেখা বিজ্ঞাপন</p>
                    <p className="font-semibold text-[#1D1219] tabular-nums mt-0.5">
                      {selectedUser.dailyAdsWatched} / {selectedUser.dailyAdsLimit}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'transactions' && (
              <div className="border border-[#F3DCE8] rounded-xl overflow-hidden">
                {userTransactions.length === 0 ? (
                  <p className="text-xs text-[#7D6874] py-8 text-center">
                    এই ব্যবহারকারীর এখনো কোনো লেনদেন নেই।
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-[#6E5966]">
                          <th className="py-2.5 px-3">আইডি / রেফারেন্স</th>
                          <th className="py-2.5 px-3">ধরন</th>
                          <th className="py-2.5 px-3 text-right">পরিমাণ</th>
                          <th className="py-2.5 px-3">তারিখ</th>
                          <th className="py-2.5 px-3 text-right">অবস্থা</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F6E3ED]">
                        {userTransactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2.5 px-3 font-mono font-semibold text-[#1D1219]">
                              {tx.reference}
                            </td>
                            <td className="py-2.5 px-3 text-[#523E49]">
                              {TX_TYPE_BN[tx.type] ?? tx.type}
                            </td>
                            <td
                              className={cn(
                                'py-2.5 px-3 text-right font-bold tabular-nums',
                                tx.isCredit ? 'text-emerald-700' : 'text-rose-700'
                              )}
                            >
                              {tx.isCredit ? '+' : '-'}
                              {formatTaka(tx.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-[#7D6874] tabular-nums">
                              {tx.createdAt}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <StatusLabel status={tx.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {detailTab === 'referrals' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-[#FDF7FA] border border-[#F3DCE8] rounded-xl px-4 py-3 text-xs">
                  <span>
                    ব্যবহারকারীর রেফারেল কোড:{' '}
                    <strong className="font-mono text-[#E60073]">{selectedUser.referralCode}</strong>
                  </span>
                  <span className="tabular-nums font-semibold text-[#1D1219]">
                    মোট আমন্ত্রিত: {Math.max(selectedUser.totalReferrals, userReferrals.length)} জন
                  </span>
                </div>
                {userReferrals.length === 0 ? (
                  <p className="text-xs text-[#7D6874] py-6 text-center">
                    এই ব্যবহারকারীর নামে এখনো কোনো রেফারেল রেকর্ড নেই।
                  </p>
                ) : (
                  <div className="border border-[#F3DCE8] rounded-xl divide-y divide-[#F6E3ED] max-h-64 overflow-y-auto">
                    {userReferrals.map((ref) => (
                      <div key={ref.id} className="px-4 py-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-[#1D1219]">{ref.name}</p>
                          <p className="text-[#7D6874] tabular-nums">
                            {ref.phoneMasked} · যোগদান {ref.joinedDate}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-emerald-700 tabular-nums">
                            +{formatTaka(ref.commissionEarned)}
                          </p>
                          <StatusLabel status={ref.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F4DCE8]">
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#EAD0DE] text-xs font-semibold text-[#54414C]"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfirmTarget({
                    user: selectedUser,
                    nextStatus: selectedUser.status === 'suspended' ? 'active' : 'suspended',
                  })
                }
                className={cn(
                  'min-h-[40px] px-4 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5',
                  selectedUser.status === 'suspended'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                )}
              >
                {selectedUser.status === 'suspended' ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>ব্যবহারকারী আনব্লক করুন</span>
                  </>
                ) : (
                  <>
                    <ShieldBan className="w-4 h-4" />
                    <span>ব্যবহারকারী ব্লক করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmStatusChange}
        loading={submitting}
        tone={confirmTarget?.nextStatus === 'suspended' ? 'danger' : 'success'}
        title={
          confirmTarget?.nextStatus === 'suspended'
            ? `${confirmTarget.user.name}-কে ব্লক করবেন?`
            : `${confirmTarget?.user.name ?? ''}-কে আনব্লক করবেন?`
        }
        description={
          confirmTarget?.nextStatus === 'suspended'
            ? 'ব্লক করা হলে এই ব্যবহারকারী রিওয়ার্ড সংগ্রহ বা উইথড্র অনুরোধ করতে পারবেন না। কার্যক্রমটি admin_logs-এ রেকর্ড থাকবে।'
            : 'আনব্লক করা হলে এই ব্যবহারকারী পুনরায় স্বাভাবিকভাবে অ্যাকাউন্ট ও আয় কার্যক্রম চালু করতে পারবেন।'
        }
        confirmLabel={confirmTarget?.nextStatus === 'suspended' ? 'ব্লক করুন' : 'আনব্লক করুন'}
      />
    </div>
  );
}
