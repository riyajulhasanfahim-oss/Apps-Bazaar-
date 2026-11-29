import { useState } from 'react';
import {
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import type { DepositRequest } from '../../types';
import { formatTaka } from '../../utils/format';

export function AdminDepositsPage() {
  const { loading, depositRequests } = useAdminData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reviewItem, setReviewItem] = useState<DepositRequest | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [pendingAction, setPendingAction] = useState<'approved' | 'rejected' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = depositRequests.filter((dep) => {
    const matchStatus = statusFilter === 'all' || dep.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      dep.id.toLowerCase().includes(q) ||
      dep.userId.toLowerCase().includes(q) ||
      dep.userName.toLowerCase().includes(q) ||
      dep.paymentTransactionId.toLowerCase().includes(q) ||
      dep.paymentReference.toLowerCase().includes(q) ||
      dep.method.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const pendingList = depositRequests.filter((d) => d.status === 'pending');
  const approvedList = depositRequests.filter((d) => d.status === 'approved');
  const rejectedList = depositRequests.filter((d) => d.status === 'rejected');

  const openReviewModal = (dep: DepositRequest) => {
    setReviewItem(dep);
    setAdminNote(dep.adminNote ?? '');
  };

  const handleConfirmDecision = async () => {
    if (!reviewItem || !pendingAction) return;
    setSubmitting(true);
    try {
      await adminService.reviewDeposit({
        depositId: reviewItem.id,
        status: pendingAction,
        adminNote: adminNote.trim(),
      });
      showToast({
        title:
          pendingAction === 'approved'
            ? `ডিপোজিট ${reviewItem.paymentTransactionId} অনুমোদিত হয়েছে`
            : `ডিপোজিট ${reviewItem.paymentTransactionId} বাতিল হয়েছে`,
        description:
          pendingAction === 'approved'
            ? `যাচাই শেষে ${reviewItem.userName}-এর ওয়ালেটে ${formatTaka(reviewItem.amount)} যুক্ত করা হয়েছে।`
            : 'কোনো ব্যালেন্স যোগ না করেই অনুরোধটি বাতিল করা হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে।',
        variant: pendingAction === 'approved' ? 'success' : 'warning',
      });
      setPendingAction(null);
      setReviewItem(null);
      setAdminNote('');
    } catch (err) {
      showToast({
        title: 'ডিপোজিট পর্যালোচনা ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'অ্যাডমিন অনুমতি ও ক্লাউড ফাংশন যাচাই করুন।',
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
          label="যাচাইয়ের অপেক্ষায়"
          value={String(pendingList.length)}
          deltaText={`মোট ${formatTaka(pendingList.reduce((s, d) => s + d.amount, 0))}`}
          icon={<Clock className="w-5 h-5" />}
          accentTone="amber"
          loading={loading}
        />
        <AdminMetricCard
          label="অনুমোদিত ডিপোজিট"
          value={formatTaka(approvedList.reduce((s, d) => s + d.amount, 0))}
          deltaText={`${approvedList.length}টি যাচাইকৃত ক্রেডিট`}
          icon={<ShieldCheck className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="বাতিলকৃত অনুরোধ"
          value={String(rejectedList.length)}
          deltaText="অবৈধ / অমিল TrxID"
          icon={<XCircle className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট ডিপোজিট অনুরোধ"
          value={String(depositRequests.length)}
          deltaText="সম্পূর্ণ ডিপোজিট খতিয়ান"
          icon={<ArrowDownToLine className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ডিপোজিট আইডি, UID, ব্যবহারকারীর নাম, TrxID, রেফারেন্স বা মাধ্যম খুঁজুন..."
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'pending', label: 'অপেক্ষমাণ' },
          { value: 'approved', label: 'অনুমোদিত' },
          { value: 'rejected', label: 'বাতিল' },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="কোনো ডিপোজিট অনুরোধ পাওয়া যায়নি"
          description={
            depositRequests.length === 0
              ? 'ব্যবহারকারীরা bKash, Nagad বা Rocket-এর মাধ্যমে ডিপোজিট জমা দিলে যাচাইয়ের জন্য এখানে দেখা যাবে।'
              : 'স্ট্যাটাস ফিল্টার পরিবর্তন করুন বা সার্চ মুছে চেষ্টা করুন।'
          }
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">ডিপোজিট আইডি</th>
                  <th className="py-3 px-4">ব্যবহারকারী</th>
                  <th className="py-3 px-4">মাধ্যম</th>
                  <th className="py-3 px-4">পেমেন্ট TrxID ও রেফারেন্স</th>
                  <th className="py-3 px-4 text-right">পরিমাণ</th>
                  <th className="py-3 px-4">স্ট্যাটাস</th>
                  <th className="py-3 px-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filtered.map((dep) => (
                  <tr key={dep.id} className="hover:bg-[#FFF9FC]">
                    <td className="py-3.5 px-5">
                      <p className="font-mono text-xs font-semibold text-[#1D1219]">
                        {dep.id.slice(0, 14)}
                      </p>
                      <p className="text-[11px] text-[#8A7582] tabular-nums">{dep.requestedAt}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1D1219]">{dep.userName}</p>
                      <p className="text-xs font-mono text-[#7D6874] truncate max-w-[150px]">
                        {dep.userId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#1D1219]">{dep.method}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-xs font-bold text-[#E60073]">
                        {dep.paymentTransactionId}
                      </p>
                      <p className="text-xs text-[#665560] truncate max-w-[200px]">
                        রেফ: {dep.paymentReference}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold tabular-nums text-[#1D1219]">
                      {formatTaka(dep.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusLabel status={dep.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => openReviewModal(dep)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#EAD0DE] text-xs font-semibold text-[#54414C] hover:border-[#E60073] hover:text-[#E60073] whitespace-nowrap"
                      >
                        {dep.status === 'pending' ? 'যাচাই করুন' : 'বিস্তারিত'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Verify / Inspect Deposit Modal */}
      <Modal
        open={Boolean(reviewItem)}
        onClose={() => !submitting && setReviewItem(null)}
        title={`ডিপোজিট ${reviewItem?.id.slice(0, 16) ?? ''}`}
        subtitle={
          reviewItem ? `${reviewItem.userName} · ${reviewItem.method} · ${reviewItem.requestedAt}` : ''
        }
        maxWidthClass="max-w-lg"
      >
        {reviewItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-[#FDF7FA] rounded-xl p-3 border border-[#F3DCE8]">
                <p className="text-xs text-[#7D6874]">পেমেন্ট মাধ্যম ও TrxID</p>
                <p className="font-bold text-[#1D1219] mt-0.5">{reviewItem.method}</p>
                <p className="font-mono text-xs font-bold text-[#E60073]">
                  {reviewItem.paymentTransactionId}
                </p>
              </div>
              <div className="bg-[#FDF7FA] rounded-xl p-3 border border-[#F3DCE8]">
                <p className="text-xs text-[#7D6874]">ডিপোজিটের পরিমাণ</p>
                <p className="font-extrabold text-emerald-700 tabular-nums text-lg mt-0.5">
                  {formatTaka(reviewItem.amount)}
                </p>
                <p className="text-[11px] text-[#7D6874] truncate">
                  রেফ: {reviewItem.paymentReference}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs bg-[#FDF7FA] border border-[#F3DCE8] rounded-xl px-3.5 py-2.5">
              <span className="text-[#6E5966]">যাচাইকরণ স্ট্যাটাস</span>
              <StatusLabel status={reviewItem.status} />
            </div>

            {reviewItem.status === 'pending' && (
              <>
                <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    অনুমোদনের আগে আপনার {reviewItem.method} স্টেটমেন্টে TrxID{' '}
                    <strong className="font-mono">{reviewItem.paymentTransactionId}</strong>-এর মাধ্যমে{' '}
                    {formatTaka(reviewItem.amount)} জমা হয়েছে কি না নিশ্চিত হয়ে নিন। অনুমোদন করলে
                    ব্যবহারকারীর ওয়ালেটে একবারই টাকা যুক্ত হবে।
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="dep-note" className="block text-xs font-semibold text-[#523E49]">
                    যাচাইকরণ / বাতিলের নোট
                  </label>
                  <textarea
                    id="dep-note"
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="যেমন: bKash স্টেটমেন্টের সাথে মিলেছে / TrxID পাওয়া যায়নি..."
                    className="w-full p-3 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
                  />
                </div>
              </>
            )}

            {reviewItem.status !== 'pending' && (
              <div className="space-y-1.5 text-xs bg-[#FDF9FB] border border-[#F3DCE8] rounded-xl p-3.5">
                <p>
                  <span className="text-[#7D6874]">ওয়ালেটে ক্রেডিট হয়েছে: </span>
                  <span className="font-bold text-[#1D1219]">
                    {reviewItem.credited ? 'হ্যাঁ (নিরাপদ ক্রেডিট সম্পন্ন)' : 'না'}
                  </span>
                </p>
                {reviewItem.verifiedByAdminEmail && (
                  <p>
                    <span className="text-[#7D6874]">পর্যালোচনাকারী: </span>
                    <span className="font-semibold text-[#1D1219]">
                      {reviewItem.verifiedByAdminEmail}
                    </span>
                  </p>
                )}
                {reviewItem.verifiedAt && (
                  <p>
                    <span className="text-[#7D6874]">পর্যালোচনার সময়: </span>
                    <span className="tabular-nums text-[#1D1219]">{reviewItem.verifiedAt}</span>
                  </p>
                )}
                <p>
                  <span className="text-[#7D6874]">অ্যাডমিন নোট: </span>
                  <span className="text-[#1D1219]">{reviewItem.adminNote || 'কোনো নোট যোগ করা হয়নি'}</span>
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#F4DCE8]">
              {reviewItem.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setPendingAction('rejected')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>ডিপোজিট বাতিল</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction('approved')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>যাচাই ও অনুমোদন</span>
                  </button>
                </>
              ) : (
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
        tone={pendingAction === 'rejected' ? 'danger' : 'success'}
        title={
          pendingAction === 'approved'
            ? 'যাচাইকৃত ডিপোজিট অনুমোদন ও ক্রেডিট করবেন?'
            : 'ডিপোজিট অনুরোধ বাতিল করবেন?'
        }
        description={
          pendingAction === 'approved'
            ? `নিশ্চিত করুন যে ${reviewItem?.method} TrxID "${reviewItem?.paymentTransactionId}"-এর মাধ্যমে ${formatTaka(reviewItem?.amount ?? 0)} পাওয়া গেছে। এটি ${reviewItem?.userName}-এর ওয়ালেটে একবারই ক্রেডিট হবে।`
            : `${reviewItem?.userName}-এর ${reviewItem?.method} ডিপোজিট অনুরোধ (${reviewItem?.paymentTransactionId}) বাতিল করবেন? কোনো টাকা ওয়ালেটে যুক্ত হবে না।`
        }
        confirmLabel={pendingAction === 'approved' ? 'অনুমোদন ও ক্রেডিট করুন' : 'ডিপোজিট বাতিল করুন'}
      />
    </div>
  );
}
