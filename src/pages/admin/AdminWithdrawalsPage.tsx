import { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  ReceiptText,
  WalletCards,
  XCircle,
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
import type { WithdrawalRequest } from '../../types';
import { formatTaka } from '../../utils/format';

const ACTION_LABEL_BN: Record<'approved' | 'paid' | 'rejected', string> = {
  approved: 'অনুমোদিত',
  paid: 'পরিশোধিত',
  rejected: 'বাতিলকৃত',
};

export function AdminWithdrawalsPage() {
  const { admin } = useAdminAuth();
  const { loading, withdrawals } = useAdminData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reviewItem, setReviewItem] = useState<WithdrawalRequest | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [txReference, setTxReference] = useState('');
  const [pendingAction, setPendingAction] = useState<'approved' | 'paid' | 'rejected' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = withdrawals.filter((w) => {
    const matchStatus = statusFilter === 'all' || w.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      w.id.toLowerCase().includes(q) ||
      w.userName.toLowerCase().includes(q) ||
      w.userId.toLowerCase().includes(q) ||
      w.accountNumber.includes(q) ||
      w.method.toLowerCase().includes(q) ||
      (w.transactionReference ?? '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const pendingList = withdrawals.filter((w) => w.status === 'pending');
  const approvedList = withdrawals.filter((w) => w.status === 'approved');
  const paidList = withdrawals.filter((w) => w.status === 'paid');

  const openReviewModal = (req: WithdrawalRequest) => {
    setReviewItem(req);
    setAdminNote(req.note ?? '');
    setTxReference(req.transactionReference ?? '');
  };

  const handleConfirmDecision = async () => {
    if (!reviewItem || !pendingAction || !admin) return;
    if (pendingAction === 'paid' && !txReference.trim()) {
      showToast({
        title: 'পেমেন্ট রেফারেন্স (TrxID) প্রয়োজন',
        description: 'পরিশোধিত হিসেবে চিহ্নিত করার আগে পেমেন্ট TrxID বা রেফারেন্স নম্বর দিন।',
        variant: 'warning',
      });
      setPendingAction(null);
      return;
    }

    setSubmitting(true);
    try {
      await adminService.reviewWithdrawal(
        { uid: admin.uid, email: admin.email },
        {
          requestId: reviewItem.id,
          status: pendingAction,
          note: adminNote.trim(),
          transactionReference: txReference.trim() || undefined,
          userName: reviewItem.userName,
          amount: reviewItem.amount,
        }
      );

      showToast({
        title: `উইথড্র ${reviewItem.id.slice(0, 12)} — ${ACTION_LABEL_BN[pendingAction]} হয়েছে`,
        description:
          pendingAction === 'rejected'
            ? 'সংরক্ষিত ব্যালেন্স ক্লাউড ফাংশনের মাধ্যমে নিরাপদে ব্যবহারকারীর ওয়ালেটে ফেরত দেওয়া হয়েছে।'
            : 'ক্লাউড ফাংশনের মাধ্যমে লেনদেন সম্পন্ন হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে।',
        variant: pendingAction === 'rejected' ? 'warning' : 'success',
      });
      setPendingAction(null);
      setReviewItem(null);
      setAdminNote('');
      setTxReference('');
    } catch (err) {
      showToast({
        title: 'উইথড্র অনুরোধ আপডেট ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'অ্যাডমিন অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminMetricCard
          label="অপেক্ষমাণ অনুরোধ"
          value={String(pendingList.length)}
          deltaText={`মোট ${formatTaka(pendingList.reduce((s, w) => s + w.amount, 0))}`}
          icon={<Clock className="w-5 h-5" />}
          accentTone="amber"
          loading={loading}
        />
        <AdminMetricCard
          label="অনুমোদিত (পেমেন্ট বাকি)"
          value={String(approvedList.length)}
          deltaText={`মোট ${formatTaka(approvedList.reduce((s, w) => s + w.amount, 0))}`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট পরিশোধিত উইথড্র"
          value={formatTaka(paidList.reduce((s, w) => s + w.amount, 0))}
          deltaText={`${paidList.length}টি সম্পন্ন পেআউট`}
          icon={<BadgeCheck className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট উইথড্র অনুরোধ"
          value={String(withdrawals.length)}
          deltaText="সর্বমোট উইথড্র তালিকা"
          icon={<WalletCards className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="অনুরোধ আইডি, ব্যবহারকারী, UID, অ্যাকাউন্ট নম্বর, মাধ্যম বা TrxID খুঁজুন..."
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'pending', label: 'অপেক্ষমাণ' },
          { value: 'approved', label: 'অনুমোদিত' },
          { value: 'paid', label: 'পরিশোধিত' },
          { value: 'rejected', label: 'বাতিল' },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={8} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="কোনো উইথড্র অনুরোধ পাওয়া যায়নি"
          description={
            withdrawals.length === 0
              ? 'ব্যবহারকারীদের জমা দেওয়া উইথড্র অনুরোধগুলো এখানে রিয়েল-টাইমে প্রদর্শিত হবে।'
              : 'ফিল্টার পরিবর্তন করে অথবা সার্চ মুছে আবার চেষ্টা করুন।'
          }
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">অনুরোধ আইডি</th>
                  <th className="py-3 px-4">ব্যবহারকারী</th>
                  <th className="py-3 px-4">পেমেন্ট মাধ্যম ও নম্বর</th>
                  <th className="py-3 px-4 text-right">মোট পরিমাণ</th>
                  <th className="py-3 px-4 text-right">নিট পেআউট</th>
                  <th className="py-3 px-4">Trx রেফারেন্স</th>
                  <th className="py-3 px-4">স্ট্যাটাস</th>
                  <th className="py-3 px-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-[#FFF9FC]">
                    <td className="py-3.5 px-5">
                      <p className="font-mono text-xs font-semibold text-[#1D1219]">
                        {req.id.slice(0, 12)}
                      </p>
                      <p className="text-[11px] text-[#8A7582] tabular-nums">{req.requestedAt}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1D1219]">{req.userName}</p>
                      <p className="text-xs font-mono text-[#7D6874] truncate max-w-[150px]">
                        {req.userId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1D1219]">{req.method}</p>
                      <p className="text-xs font-mono text-[#665560]">{req.accountNumber}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold tabular-nums text-[#1D1219]">
                      {formatTaka(req.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#523E49]">
                      {formatTaka(req.netAmount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-xs text-[#1D1219]">
                        {req.transactionReference || '—'}
                      </p>
                      {req.note && (
                        <p className="text-[11px] text-[#7D6874] truncate max-w-[150px]">
                          {req.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusLabel status={req.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => openReviewModal(req)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#EAD0DE] text-xs font-semibold text-[#54414C] hover:border-[#E60073] hover:text-[#E60073] whitespace-nowrap"
                      >
                        {req.status === 'approved'
                          ? 'পরিশোধিত করুন'
                          : req.status === 'pending'
                            ? 'পর্যালোচনা'
                            : 'বিস্তারিত'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Review & Payout Modal */}
      <Modal
        open={Boolean(reviewItem)}
        onClose={() => !submitting && setReviewItem(null)}
        title={`উইথড্র অনুরোধ ${reviewItem?.id.slice(0, 14) ?? ''}`}
        subtitle={
          reviewItem ? `${reviewItem.userName} · ${reviewItem.method} · ${reviewItem.requestedAt}` : ''
        }
        maxWidthClass="max-w-lg"
      >
        {reviewItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-[#FDF7FA] rounded-xl p-3 border border-[#F3DCE8]">
                <p className="text-xs text-[#7D6874]">পেমেন্ট মাধ্যম ও নম্বর</p>
                <p className="font-bold text-[#1D1219] mt-0.5">{reviewItem.method}</p>
                <p className="font-mono text-xs text-[#523E49]">{reviewItem.accountNumber}</p>
              </div>
              <div className="bg-[#FDF7FA] rounded-xl p-3 border border-[#F3DCE8]">
                <p className="text-xs text-[#7D6874]">অনুরোধকৃত / নিট পেআউট</p>
                <p className="font-extrabold text-[#E60073] tabular-nums mt-0.5">
                  {formatTaka(reviewItem.netAmount)}
                </p>
                <p className="text-[11px] text-[#7D6874] tabular-nums">
                  মোট {formatTaka(reviewItem.amount)} · ফি {formatTaka(reviewItem.fee)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs bg-[#FDF7FA] border border-[#F3DCE8] rounded-xl px-3.5 py-2.5">
              <span className="text-[#6E5966]">বর্তমান স্ট্যাটাস</span>
              <StatusLabel status={reviewItem.status} />
            </div>

            {(reviewItem.status === 'pending' || reviewItem.status === 'approved') && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="wdr-trx" className="block text-xs font-semibold text-[#523E49]">
                    পেমেন্ট ট্রানজেকশন রেফারেন্স (TrxID)
                    {reviewItem.status === 'approved' && (
                      <span className="text-[#E60073]"> *পরিশোধিত করতে বাধ্যতামূলক</span>
                    )}
                  </label>
                  <div className="relative">
                    <ReceiptText className="w-4 h-4 text-[#8C7583] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="wdr-trx"
                      type="text"
                      value={txReference}
                      onChange={(e) => setTxReference(e.target.value)}
                      placeholder="যেমন: BKASH9X82KLMN"
                      className="w-full h-11 pl-9 pr-3.5 rounded-xl border border-[#EAD0DE] font-mono text-sm focus:outline-none focus:border-[#E60073]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wdr-note" className="block text-xs font-semibold text-[#523E49]">
                    অ্যাডমিন নোট
                  </label>
                  <textarea
                    id="wdr-note"
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="যাচাইকরণ বা পেআউট সংক্রান্ত নোট লিখুন..."
                    className="w-full p-3 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
                  />
                </div>
              </>
            )}

            {(reviewItem.status === 'paid' || reviewItem.status === 'rejected') && (
              <div className="space-y-2 text-xs bg-[#FDF9FB] border border-[#F3DCE8] rounded-xl p-3.5">
                <p>
                  <span className="text-[#7D6874]">ট্রানজেকশন রেফারেন্স: </span>
                  <span className="font-mono font-bold text-[#1D1219]">
                    {reviewItem.transactionReference || '—'}
                  </span>
                </p>
                {reviewItem.paidAt && (
                  <p>
                    <span className="text-[#7D6874]">পরিশোধের সময়: </span>
                    <span className="font-semibold text-[#1D1219] tabular-nums">
                      {reviewItem.paidAt}
                    </span>
                  </p>
                )}
                <p>
                  <span className="text-[#7D6874]">অ্যাডমিন নোট: </span>
                  <span className="text-[#1D1219]">{reviewItem.note || 'কোনো নোট যোগ করা হয়নি'}</span>
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#F4DCE8]">
              {reviewItem.status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => setPendingAction('rejected')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>বাতিল করুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction('approved')}
                    className="min-h-[40px] px-4 py-2 rounded-xl brand-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>অনুমোদন করুন</span>
                  </button>
                </>
              )}

              {reviewItem.status === 'approved' && (
                <>
                  <button
                    type="button"
                    onClick={() => setPendingAction('rejected')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>বাতিল করুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction('paid')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <BadgeCheck className="w-4 h-4" />
                    <span>পরিশোধিত হিসেবে চিহ্নিত করুন</span>
                  </button>
                </>
              )}

              {(reviewItem.status === 'paid' || reviewItem.status === 'rejected') && (
                <button
                  type="button"
                  onClick={() => setReviewItem(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#EAD0DE] text-xs font-semibold text-[#54414C]"
                >
                  বন্ধ করুন
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingAction && reviewItem)}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmDecision}
        loading={submitting}
        tone={
          pendingAction === 'rejected'
            ? 'danger'
            : pendingAction === 'paid'
              ? 'success'
              : 'primary'
        }
        title={
          pendingAction === 'approved'
            ? 'উইথড্র অনুরোধ অনুমোদন করবেন?'
            : pendingAction === 'paid'
              ? 'অনুমোদিত উইথড্র পরিশোধিত করবেন?'
              : 'উইথড্র অনুরোধ বাতিল করবেন?'
        }
        description={
          pendingAction === 'approved'
            ? `${reviewItem?.method} (${reviewItem?.accountNumber}) নম্বরে ${formatTaka(reviewItem?.netAmount ?? 0)} নিট পেআউট অনুমোদন করবেন? টাকা পাঠানোর পর আপনি এটি পরিশোধিত হিসেবে চিহ্নিত করতে পারবেন।`
            : pendingAction === 'paid'
              ? `নিশ্চিত করুন যে ${reviewItem?.accountNumber} নম্বরে ${formatTaka(reviewItem?.netAmount ?? 0)} পাঠানো হয়েছে এবং রেফারেন্স "${txReference.trim() || 'প্রয়োজন'}" সঠিক।`
              : `${reviewItem?.userName}-এর এই উইথড্র অনুরোধ বাতিল করবেন? সংরক্ষিত ${formatTaka(reviewItem?.amount ?? 0)} স্বয়ংক্রিয়ভাবে এবং একবারই ব্যবহারকারীর ব্যালেন্সে ফেরত দেওয়া হবে।`
        }
        confirmLabel={
          pendingAction === 'approved'
            ? 'অনুমোদন করুন'
            : pendingAction === 'paid'
              ? 'পরিশোধ নিশ্চিত করুন'
              : 'অনুরোধ বাতিল করুন'
        }
      />
    </div>
  );
}
