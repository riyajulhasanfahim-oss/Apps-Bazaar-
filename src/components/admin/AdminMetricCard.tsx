import React from 'react';
import { cn } from '../../utils/cn';

interface AdminMetricCardProps {
  label: string;
  value: string;
  deltaText?: string;
  icon: React.ReactNode;
  accentTone?: 'pink' | 'emerald' | 'amber' | 'blue' | 'rose';
  loading?: boolean;
}

const TONE_MAP = {
  pink: 'bg-[#FFF0F7] text-[#E60073]',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  blue: 'bg-blue-50 text-blue-700',
  rose: 'bg-rose-50 text-rose-700',
};

export function AdminMetricCard({
  label,
  value,
  deltaText,
  icon,
  accentTone = 'pink',
  loading = false,
}: AdminMetricCardProps) {
  return (
    <div className="bg-white border border-[#F0D6E4] rounded-2xl p-5 flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#6E5966]">{label}</p>
        {loading ? (
          <div className="h-8 w-24 rounded-lg bg-[#F6E3ED] animate-pulse mt-2" />
        ) : (
          <p className="text-2xl font-extrabold text-[#1D1219] tabular-nums mt-1.5 font-[var(--font-display)] truncate">
            {value}
          </p>
        )}
        {deltaText && <p className="text-xs text-[#7D6874] mt-1 truncate">{deltaText}</p>}
      </div>
      <div
        className={cn(
          'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
          TONE_MAP[accentTone]
        )}
      >
        {icon}
      </div>
    </div>
  );
}
