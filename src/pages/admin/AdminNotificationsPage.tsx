import { useMemo, useState } from 'react';
import { Bell, CheckCheck, Loader2, MailOpen, Send, Users } from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import type { NotificationItem } from '../../types';
import { cn } from '../../utils/cn';

const CATEGORY_LABELS: Record<NotificationItem['category'], string> = {
  system: 'সিস্টেম',
  earning: 'আয়',
  bonus: 'বোনাস',
  withdraw: 'উইথড্র',
};

export function AdminNotificationsPage() {
  const { admin } = useAdminAuth();
  const { loading, users, notifications } = useAdminData();
  const { showToast } = useToast();

  const [targetMode, setTargetMode] = useState<'all_active' | 'single'>('all_active');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [category, setCategory] = useState<NotificationItem['category']>('system');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const activeUsers = useMemo(() => users.filter((u) => u.status === 'active'), [users]);

  const userNameMap = useMemo(() => {
    const map: Record<string, { name: string; email: string }> = {};
    users.forEach((u) => {
      map[u.id] = { name: u.name, email: u.email };
    });
    return map;
  }, [users]);

  const recipientIds = useMemo(() => {
    if (targetMode === 'all_active') {
      return activeUsers.map((u) => u.id);
    }
    return selectedUserId ? [selectedUserId] : [];
  }, [targetMode, activeUsers, selectedUserId]);

  const filteredNotifications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      const matchCategory = categoryFilter === 'all' || n.category === categoryFilter;
      const recipientInfo = n.userId ? userNameMap[n.userId] : undefined;
      const matchSearch =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.userId ?? '').toLowerCase().includes(q) ||
        (recipientInfo?.name ?? '').toLowerCase().includes(q) ||
        (recipientInfo?.email ?? '').toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [notifications, categoryFilter, search, userNameMap]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const readCount = notifications.length - unreadCount;

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showToast({ title: 'শিরোনাম ও বার্তা উভয়ই লিখুন', variant: 'warning' });
      return;
    }
    if (recipientIds.length === 0) {
      showToast({
        title:
          targetMode === 'all_active'
            ? 'পাঠানোর মতো কোনো সক্রিয় ব্যবহারকারী পাওয়া যায়নি'
            : 'একজন প্রাপক নির্বাচন করুন',
        variant: 'warning',
      });
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    if (!admin) return;
    setSending(true);
    try {
      const sentCount = await adminService.sendNotifications(
        { uid: admin.uid, email: admin.email },
        {
          recipientUserIds: recipientIds,
          title: title.trim(),
          message: message.trim(),
          category,
        }
      );
      showToast({
        title: `${sentCount} জন ব্যবহারকারীর কাছে নোটিফিকেশন পাঠানো হয়েছে`,
        description: 'Firestore-এ সংরক্ষিত ও admin_logs-এ রেকর্ড করা হয়েছে।',
        variant: 'success',
      });
      setTitle('');
      setMessage('');
      setConfirmOpen(false);
    } catch (err) {
      showToast({
        title: 'নোটিফিকেশন পাঠানো যায়নি',
        description: err instanceof Error ? err.message : 'অ্যাডমিন অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminMetricCard
          label="মোট পাঠানো নোটিফিকেশন"
          value={notifications.length.toLocaleString('en-US')}
          deltaText="Firestore notifications সংগ্রহ"
          icon={<Bell className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="অপঠিত নোটিফিকেশন"
          value={unreadCount.toLocaleString('en-US')}
          deltaText="ব্যবহারকারীদের ইনবক্সে অপেক্ষমাণ"
          icon={<MailOpen className="w-5 h-5" />}
          accentTone="amber"
          loading={loading}
        />
        <AdminMetricCard
          label="পঠিত নোটিফিকেশন"
          value={readCount.toLocaleString('en-US')}
          deltaText={`সক্রিয় প্রাপক: ${activeUsers.length} জন`}
          icon={<CheckCheck className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
      </section>

      {/* Compose & Send Notification Form */}
      <form
        onSubmit={handleOpenConfirm}
        className="bg-white border border-[#F0D6E4] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1D1219]">নতুন নোটিফিকেশন পাঠান</h2>
            <p className="text-xs text-[#7D6874]">
              সকল সক্রিয় ব্যবহারকারী অথবা নির্দিষ্ট কোনো ব্যবহারকারীর কাছে তাৎক্ষণিক বার্তা পাঠান
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-[#FDF2F8] rounded-xl border border-[#F3DCE8]">
            <button
              type="button"
              onClick={() => setTargetMode('all_active')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap',
                targetMode === 'all_active'
                  ? 'bg-[#E60073] text-white'
                  : 'text-[#665560] hover:text-[#1D1219]'
              )}
            >
              সকল সক্রিয় ({activeUsers.length})
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('single')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap',
                targetMode === 'single'
                  ? 'bg-[#E60073] text-white'
                  : 'text-[#665560] hover:text-[#1D1219]'
              )}
            >
              নির্দিষ্ট ব্যবহারকারী
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {targetMode === 'single' ? (
            <div className="space-y-1.5">
              <label htmlFor="notif-user" className="block text-xs font-semibold text-[#523E49]">
                প্রাপক নির্বাচন করুন
              </label>
              <select
                id="notif-user"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
              >
                <option value="">-- ব্যবহারকারী নির্বাচন করুন --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email || u.id.slice(0, 10)})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="rounded-xl bg-[#FFF6FA] border border-[#F3DCE8] px-4 py-3 flex items-center gap-3">
              <Users className="w-5 h-5 text-[#E60073] shrink-0" />
              <p className="text-xs text-[#523E49] leading-relaxed">
                মোট <strong className="text-[#1D1219]">{activeUsers.length} জন</strong> সক্রিয়
                ব্যবহারকারীর নোটিফিকেশন ইনবক্সে এই বার্তাটি পাঠানো হবে।
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="notif-cat" className="block text-xs font-semibold text-[#523E49]">
              নোটিফিকেশন ক্যাটাগরি
            </label>
            <select
              id="notif-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as NotificationItem['category'])}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
            >
              <option value="system">সিস্টেম ঘোষণা</option>
              <option value="bonus">বোনাস ও অফার</option>
              <option value="earning">আয় সংক্রান্ত</option>
              <option value="withdraw">উইথড্র ও পেমেন্ট</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="notif-title" className="block text-xs font-semibold text-[#523E49]">
            নোটিফিকেশন শিরোনাম
          </label>
          <input
            id="notif-title"
            type="text"
            maxLength={160}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="যেমন: নতুন উচ্চ রিওয়ার্ডের বিজ্ঞাপন যুক্ত হয়েছে!"
            className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="notif-msg" className="block text-xs font-semibold text-[#523E49]">
            বিস্তারিত বার্তা
          </label>
          <textarea
            id="notif-msg"
            rows={3}
            maxLength={500}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="ব্যবহারকারীদের জন্য স্পষ্ট ও সংক্ষিপ্ত বার্তা লিখুন..."
            className="w-full p-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending}
            className="min-h-[44px] px-6 rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold inline-flex items-center gap-2 shadow-[0_6px_16px_rgba(230,0,115,0.24)] disabled:opacity-60 whitespace-nowrap"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>নোটিফিকেশন পাঠান</span>
          </button>
        </div>
      </form>

      {/* Sent Notifications History */}
      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="শিরোনাম, বার্তা, ব্যবহারকারীর নাম বা UID দিয়ে খুঁজুন..."
        activeFilter={categoryFilter}
        onFilterChange={setCategoryFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'system', label: 'সিস্টেম' },
          { value: 'bonus', label: 'বোনাস' },
          { value: 'earning', label: 'আয়' },
          { value: 'withdraw', label: 'উইথড্র' },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          title="কোনো নোটিফিকেশন পাওয়া যায়নি"
          description="পাঠানো নোটিফিকেশনসমূহ এখানে রিয়েল-টাইমে প্রদর্শিত হবে।"
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">প্রাপক</th>
                  <th className="py-3 px-4">ক্যাটাগরি</th>
                  <th className="py-3 px-4">শিরোনাম ও বার্তা</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-5 text-right">সময়</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filteredNotifications.map((item) => {
                  const recipient = item.userId ? userNameMap[item.userId] : undefined;
                  return (
                    <tr key={item.id} className="hover:bg-[#FFF9FC]">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-[#1D1219]">
                          {recipient?.name || 'ব্যবহারকারী'}
                        </p>
                        <p className="text-[11px] font-mono text-[#8A7582] truncate max-w-[150px]">
                          {item.userId || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-[#523E49] whitespace-nowrap">
                        {CATEGORY_LABELS[item.category] ?? item.category}
                      </td>
                      <td className="py-3.5 px-4 max-w-[360px]">
                        <p className="font-bold text-xs text-[#1D1219]">{item.title}</p>
                        <p className="text-xs text-[#665560] line-clamp-2 mt-0.5">{item.message}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                        <span className={item.read ? 'text-emerald-700' : 'text-amber-700'}>
                          {item.read ? 'পঠিত' : 'অপঠিত'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs text-[#7D6874] tabular-nums whitespace-nowrap">
                        {item.timeAgo}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSend}
        loading={sending}
        tone="primary"
        title="নোটিফিকেশন পাঠানো নিশ্চিত করুন"
        description={
          targetMode === 'all_active'
            ? `আপনি কি মোট ${recipientIds.length} জন সক্রিয় ব্যবহারকারীর কাছে "${title.trim()}" শিরোনামের নোটিফিকেশনটি পাঠাতে চান?`
            : `নির্বাচিত ব্যবহারকারীর কাছে "${title.trim()}" নোটিফিকেশনটি পাঠানো হবে।`
        }
        confirmLabel="পাঠান"
      />
    </div>
  );
}
