import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Download } from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { exportToCsv, formatTaka } from '../../utils/format';

const TX_TYPE_LABEL_BN: Record<string, string> = {
  ad_view: 'বিজ্ঞাপন দেখা',
  survey: 'সার্ভে আয়',
  bonus: 'দৈনিক বোনাস',
  referral: 'রেফারেল বোনাস',
  withdraw: 'উইথড্র',
  deposit: 'ডিপোজিট',
};

export function AdminTransactionsPage() {
  const { loading, transactions, users } = useAdminData();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const userNameById = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach((u) => {
      map[u.id] = u.name;
    });
    return map;
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchType = typeFilter === 'all' || tx.type === typeFilter;
      const resolvedName = (tx.userName || userNameById[tx.userId] || '').toLowerCase();
      const matchSearch =
        !q ||
        tx.id.toLowerCase().includes(q) ||
        tx.userId.toLowerCase().includes(q) ||
        resolvedName.includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        (tx.title ?? '').toLowerCase().includes(q) ||
        (tx.description ?? '').toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [transactions, typeFilter, search, userNameById]);

  const creditsTotal = transactions
    .filter((t) => t.isCredit && t.status === 'completed')
    .reduce((sum, t) => sum + t.amount, 0);
  const debitsTotal = transactions
    .filter((t) => !t.isCredit && t.status !== 'rejected')
    .reduce((sum, t) => sum + t.amount, 0);

  const handleExport = () => {
    if (filtered.length === 0) {
      showToast({ title: 'এক্সপোর্ট করার মতো কোনো লেনদেন নেই', variant: 'info' });
      return;
    }
    exportToCsv(
      'ad-view-earn-transactions.csv',
      [
        'Transaction ID',
        'User ID',
        'User Name',
        'Type',
        'Method',
        'Amount (BDT)',
        'Direction',
        'Status',
        'Reference',
        'Description',
        'Date',
      ],
      filtered.map((t) => [
        t.id,
        t.userId,
        t.userName || userNameById[t.userId] || t.userId,
        t.type,
        t.method ?? 'System',
        t.amount,
        t.isCredit ? 'Credit' : 'Debit',
        t.status,
        t.reference,
        t.description || t.title || '',
        t.createdAt,
      ])
    );
    showToast({ title: `${filtered.length}টি লেনদেন CSV হিসেবে এক্সপোর্ট হয়েছে`, variant: 'success' });
  };

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminMetricCard
          label="মোট লেনদেন"
          value={transactions.length.toLocaleString('en-US')}
          icon={<ArrowLeftRight className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="যাচাইকৃত ক্রেডিট"
          value={formatTaka(creditsTotal)}
          icon={<ArrowDownLeft className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট উইথড্র পরিমাণ"
          value={formatTaka(debitsTotal)}
          icon={<ArrowUpRight className="w-5 h-5" />}
          accentTone="amber"
          loading={loading}
        />
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="লেনদেন আইডি, ব্যবহারকারীর নাম, UID বা রেফারেন্স খুঁজুন..."
        activeFilter={typeFilter}
        onFilterChange={setTypeFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'ad_view', label: 'বিজ্ঞাপন' },
          { value: 'survey', label: 'সার্ভে' },
          { value: 'bonus', label: 'বোনাস' },
          { value: 'referral', label: 'রেফারেল' },
          { value: 'withdraw', label: 'উইথড্র' },
          { value: 'deposit', label: 'ডিপোজিট' },
        ]}
        rightSlot={
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[40px] px-4 rounded-xl border border-[#EAD0DE] bg-white hover:border-[#E60073] hover:text-[#E60073] text-xs font-bold text-[#54414C] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>CSV এক্সপোর্ট</span>
          </button>
        }
      />

      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="কোনো লেনদেন পাওয়া যায়নি"
          description={
            transactions.length === 0
              ? 'সার্ভার-যাচাইকৃত আর্থিক লেনদেনগুলো Firestore-এ সংরক্ষিত হলে এখানে রিয়েল-টাইমে দেখা যাবে।'
              : 'সার্চ টেক্সট বা লেনদেনের ধরন পরিবর্তন করে চেষ্টা করুন।'
          }
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1020px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">লেনদেন আইডি</th>
                  <th className="py-3 px-4">ব্যবহারকারী</th>
                  <th className="py-3 px-4">ধরন</th>
                  <th className="py-3 px-4">বিবরণ</th>
                  <th className="py-3 px-4">রেফারেন্স</th>
                  <th className="py-3 px-4 text-right">পরিমাণ</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-5 text-right">স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FFF9FC]">
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#1D1219]">
                      {tx.id.slice(0, 14)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#1D1219]">
                        {tx.userName || userNameById[tx.userId] || 'ব্যবহারকারী'}
                      </p>
                      <p className="text-[11px] font-mono text-[#8A7582] truncate max-w-[140px]">
                        {tx.userId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-semibold text-[#1D1219]">
                        {TX_TYPE_LABEL_BN[tx.type] ?? tx.type.replace('_', ' ')}
                      </p>
                      <p className="text-[11px] text-[#7D6874]">{tx.method ?? 'সিস্টেম'}</p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="text-xs font-semibold text-[#1D1219] truncate">
                        {tx.title || TX_TYPE_LABEL_BN[tx.type] || tx.type}
                      </p>
                      {tx.description && (
                        <p className="text-[11px] text-[#665560] line-clamp-2 mt-0.5">
                          {tx.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#7D6874]">{tx.reference}</td>
                    <td
                      className={`py-3.5 px-4 text-right font-bold tabular-nums ${
                        tx.isCredit ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {tx.isCredit ? '+' : '-'}
                      {formatTaka(tx.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#7D6874] tabular-nums">
                      {tx.createdAt}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <StatusLabel status={tx.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
