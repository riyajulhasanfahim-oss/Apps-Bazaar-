import { useState } from 'react';
import { Bell, CheckCheck, Gift, Info, TrendingUp, Wallet } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';

const NOTIF_TABS = [
  { id: 'all', label: 'সব' },
  { id: 'earning', label: 'আয়' },
  { id: 'bonus', label: 'বোনাস' },
  { id: 'withdraw', label: 'উইথড্র' },
  { id: 'system', label: 'সিস্টেম' },
];

const ICON_MAP = {
  earning: TrendingUp,
  bonus: Gift,
  withdraw: Wallet,
  system: Info,
};

export function NotificationsPage() {
  const { notifications, unreadNotificationsCount, markNotificationRead, markAllNotificationsRead } =
    useAppState();
  const { showToast } = useToast();
  const [tab, setTab] = useState('all');

  const visible = notifications.filter((n) => tab === 'all' || n.category === tab);

  const handleMarkAll = () => {
    markAllNotificationsRead();
    showToast({ title: 'সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে', variant: 'success' });
  };

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="নোটিফিকেশন"
        subtitle={`অপঠিত বার্তা: ${unreadNotificationsCount} টি`}
        backTo="/"
        rightSlot={
          unreadNotificationsCount > 0 ? (
            <button
              type="button"
              onClick={handleMarkAll}
              className="px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCheck className="w-4 h-4" />
              <span>সব পড়ুন</span>
            </button>
          ) : null
        }
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-4">
        <div className="flex items-center gap-1.5 p-1 bg-[#FFEBF4] rounded-xl overflow-x-auto">
          {NOTIF_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0',
                tab === t.id ? 'bg-[#E60073] text-white' : 'text-[#5C4854] hover:text-[#1D1219]'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            title="কোনো নোটিফিকেশন নেই"
            description="এই ক্যাটাগরিতে আপনার কোনো নতুন বার্তা নেই।"
          />
        ) : (
          <div className="space-y-3">
            {visible.map((item) => {
              const Icon = ICON_MAP[item.category] ?? Bell;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => markNotificationRead(item.id)}
                  className={cn(
                    'w-full text-left rounded-2xl p-4 border transition-colors flex items-start gap-3.5',
                    item.read
                      ? 'bg-white border-[#F3DCE8]'
                      : 'bg-[#FFF5FA] border-[#F0B4D3]'
                  )}
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
                      item.read
                        ? 'bg-[#F6E8F0] text-[#7A6873]'
                        : 'bg-[#E60073] text-white'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm sm:text-[15px] font-bold text-[#1D1219] leading-snug">
                        {item.title}
                      </h2>
                      <span className="text-[11px] text-[#7A6873] whitespace-nowrap shrink-0">
                        {item.timeAgo}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#5E4A56] mt-1 leading-relaxed">
                      {item.message}
                    </p>
                    {!item.read && (
                      <p className="text-[11px] font-semibold text-[#E60073] mt-1.5">
                        নতুন বার্তা · পঠিত করতে ট্যাপ করুন
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
