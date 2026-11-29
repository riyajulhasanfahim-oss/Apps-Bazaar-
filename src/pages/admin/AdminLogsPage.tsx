import { useMemo, useState } from 'react';
import { History, ShieldCheck } from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { useAdminData } from '../../hooks/useAdminData';

const TARGET_LABEL_BN: Record<string, string> = {
  user: 'ব্যবহারকারী',
  advertisement: 'বিজ্ঞাপন',
  survey: 'সার্ভে',
  withdrawal: 'উইথড্র',
  deposit: 'ডিপোজিট',
  notification: 'নোটিফিকেশন',
  settings: 'সেটিংস',
};

export function AdminLogsPage() {
  const { loading, adminLogs } = useAdminData();
  const [search, setSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adminLogs.filter((log) => {
      const matchTarget = targetFilter === 'all' || log.targetType === targetFilter;
      const matchSearch =
        !q ||
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.adminEmail.toLowerCase().includes(q) ||
        log.targetId.toLowerCase().includes(q);
      return matchTarget && matchSearch;
    });
  }, [adminLogs, targetFilter, search]);

  const uniqueAdmins = useMemo(
    () => new Set(adminLogs.map((l) => l.adminUid)).size,
    [adminLogs]
  );

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <AdminMetricCard
          label="সংরক্ষিত অ্যাডমিন কার্যক্রম"
          value={adminLogs.length.toLocaleString('en-US')}
          deltaText="অপরিবর্তনীয় Firestore admin_logs রেকর্ড"
          icon={<History className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="সক্রিয় অ্যাডমিনিস্ট্রেটর"
          value={uniqueAdmins.toLocaleString('en-US')}
          deltaText="যাচাইকৃত Firebase অ্যাডমিন সেশন"
          icon={<ShieldCheck className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="অ্যাকশন, অ্যাডমিন ইমেইল, টার্গেট আইডি বা বিবরণ খুঁজুন..."
        activeFilter={targetFilter}
        onFilterChange={setTargetFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'user', label: 'ব্যবহারকারী' },
          { value: 'advertisement', label: 'বিজ্ঞাপন' },
          { value: 'survey', label: 'সার্ভে' },
          { value: 'withdrawal', label: 'উইথড্র' },
          { value: 'deposit', label: 'ডিপোজিট' },
          { value: 'notification', label: 'নোটিফিকেশন' },
          { value: 'settings', label: 'সেটিংস' },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="কোনো অ্যাডমিন অডিট লগ পাওয়া যায়নি"
          description="ব্যবহারকারী ব্লক, বিজ্ঞাপন/সার্ভে পরিবর্তন, উইথড্র বা ডিপোজিট পর্যালোচনা, নোটিফিকেশন পাঠানো এবং সেটিংস পরিবর্তনের সব কার্যক্রম স্বয়ংক্রিয়ভাবে /admin_logs-এ সংরক্ষিত হয়।"
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">সময়</th>
                  <th className="py-3 px-4">অ্যাডমিন</th>
                  <th className="py-3 px-4">কার্যক্রম</th>
                  <th className="py-3 px-4">টার্গেট</th>
                  <th className="py-3 px-5">বিস্তারিত</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FFF9FC]">
                    <td className="py-3.5 px-5 text-xs text-[#665560] tabular-nums whitespace-nowrap">
                      {log.createdAt}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-semibold text-[#1D1219]">{log.adminEmail}</p>
                      <p className="text-[11px] font-mono text-[#8A7582] truncate max-w-[140px]">
                        {log.adminUid}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-[#E60073] whitespace-nowrap">
                      {log.action.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#523E49] whitespace-nowrap">
                      <span className="font-semibold">
                        {TARGET_LABEL_BN[log.targetType] ?? log.targetType}
                      </span>
                      <span className="text-[#8A7582]"> · </span>
                      <span className="font-mono text-[11px]">{log.targetId.slice(0, 14)}</span>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[#1D1219] max-w-[360px]">
                      {log.details}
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
