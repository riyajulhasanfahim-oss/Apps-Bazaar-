import { CheckCircle2, Clock, PauseCircle, XCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

type StatusValue =
  | 'completed'
  | 'approved'
  | 'paid'
  | 'active'
  | 'resolved'
  | 'pending'
  | 'in_progress'
  | 'open'
  | 'paused'
  | 'rejected'
  | 'suspended';

interface StatusLabelProps {
  status: StatusValue;
  label?: string;
  className?: string;
}

const STATUS_MAP: Record<
  StatusValue,
  { defaultLabel: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  completed: { defaultLabel: 'সম্পন্ন', colorClass: 'text-emerald-700', Icon: CheckCircle2 },
  approved: { defaultLabel: 'অনুমোদিত', colorClass: 'text-blue-700', Icon: CheckCircle2 },
  paid: { defaultLabel: 'পরিশোধিত', colorClass: 'text-emerald-700', Icon: CheckCircle2 },
  active: { defaultLabel: 'সক্রিয়', colorClass: 'text-emerald-700', Icon: CheckCircle2 },
  resolved: { defaultLabel: 'সমাধান হয়েছে', colorClass: 'text-emerald-700', Icon: CheckCircle2 },
  pending: { defaultLabel: 'অপেক্ষমাণ', colorClass: 'text-amber-700', Icon: Clock },
  in_progress: { defaultLabel: 'প্রক্রিয়াধীন', colorClass: 'text-amber-700', Icon: Clock },
  open: { defaultLabel: 'নতুন', colorClass: 'text-[#E60073]', Icon: Clock },
  paused: { defaultLabel: 'বিরতিতে', colorClass: 'text-slate-600', Icon: PauseCircle },
  rejected: { defaultLabel: 'বাতিল', colorClass: 'text-rose-700', Icon: XCircle },
  suspended: { defaultLabel: 'ব্লকড', colorClass: 'text-rose-700', Icon: XCircle },
};

export function StatusLabel({ status, label, className }: StatusLabelProps) {
  const cfg = STATUS_MAP[status];
  const Icon = cfg.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0',
        cfg.colorClass,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? cfg.defaultLabel}</span>
    </span>
  );
}
