import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatTaka } from '../../utils/format';
import { PinkWalletIcon } from './QuickActionIcons';

interface BalanceCardProps {
  balance: number;
  className?: string;
}

export function BalanceCard({ balance, className = '' }: BalanceCardProps) {
  return (
    <div
      className={`bg-gradient-to-r from-[#FFF5FA] via-[#FFFFFF] to-[#FFF0F7] rounded-[24px] px-4 py-3.5 sm:px-5 sm:py-4 shadow-[0_8px_28px_rgba(148,0,74,0.16)] flex items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="shrink-0">
          <PinkWalletIcon className="w-11 h-11 sm:w-12 sm:h-12" />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#665560] leading-tight">
            ব্যবহারযোগ্য ব্যালেন্স
          </p>
          <p className="text-[24px] sm:text-[30px] font-extrabold tracking-tight text-[#1D1219] tabular-nums leading-tight mt-0.5 font-[var(--font-display)] truncate">
            {formatTaka(balance)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:block w-px h-10 bg-[#F3C5DC]" aria-hidden="true" />
        <Link
          to="/withdraw"
          className="brand-gradient hover:brightness-105 active:scale-[0.98] transition-transform text-white font-semibold text-sm px-4 sm:px-5 min-h-[44px] rounded-full inline-flex items-center justify-center gap-1 shadow-[0_6px_16px_rgba(230,0,115,0.32)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E60073]"
        >
          <span>উইথড্র করুন</span>
          <ChevronRight className="w-4 h-4 stroke-[2.5]" />
        </Link>
      </div>
    </div>
  );
}
