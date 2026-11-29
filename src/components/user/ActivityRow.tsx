import { ArrowDownLeft, ArrowUpRight, ClipboardCheck, Gift, Play, Users } from 'lucide-react';
import type { ActivityRecord } from '../../types';
import { formatSignedTaka } from '../../utils/format';

interface ActivityRowProps {
  activity: ActivityRecord;
}

const CATEGORY_STYLE = {
  ad_view: { bg: 'bg-[#E60073]', text: 'text-white', Icon: Play },
  referral: { bg: 'bg-[#7C3AED]', text: 'text-white', Icon: Gift },
  survey: { bg: 'bg-[#16A34A]', text: 'text-white', Icon: ClipboardCheck },
  bonus: { bg: 'bg-[#F59E0B]', text: 'text-white', Icon: Gift },
  withdraw: { bg: 'bg-[#2563EB]', text: 'text-white', Icon: ArrowUpRight },
  deposit: { bg: 'bg-[#0D9488]', text: 'text-white', Icon: ArrowDownLeft },
} as const;

export function ActivityRow({ activity }: ActivityRowProps) {
  const cfg = CATEGORY_STYLE[activity.category] ?? {
    bg: 'bg-[#E60073]',
    text: 'text-white',
    Icon: Users,
  };
  const Icon = cfg.Icon;

  return (
    <div className="flex items-center justify-between gap-3 bg-white border border-[#F3DFE9] rounded-2xl px-4 py-3.5 hover:border-[#F0B8D4] transition-colors">
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className={`w-10 h-10 rounded-full ${cfg.bg} ${cfg.text} flex items-center justify-center shrink-0 shadow-xs`}
        >
          <Icon className="w-4 h-4 fill-current" />
        </div>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-[#1D1219] truncate leading-snug">
            {activity.title}
          </p>
          <p className="text-xs text-[#7A6873] mt-0.5 tabular-nums">{activity.timestamp}</p>
        </div>
      </div>

      <div className="text-right shrink-0">
        <p
          className={`text-[15px] sm:text-base font-bold tabular-nums whitespace-nowrap ${
            activity.isCredit ? 'text-[#15803D]' : 'text-[#BE123C]'
          }`}
        >
          {formatSignedTaka(activity.amount, activity.isCredit)}
        </p>
        {activity.reference && (
          <p className="text-[11px] font-mono text-[#8A7582] mt-0.5">{activity.reference}</p>
        )}
      </div>
    </div>
  );
}
