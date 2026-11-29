import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface UserPageHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  rightSlot?: React.ReactNode;
}

export function UserPageHeader({ title, subtitle, backTo, rightSlot }: UserPageHeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (backTo) {
      navigate(backTo);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="brand-header-gradient text-white px-4 pt-5 pb-7 sm:px-6 lg:rounded-b-3xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="min-w-[42px] min-h-[42px] rounded-full bg-white/15 hover:bg-white/25 transition-colors flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            aria-label="পেছনে যান"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold leading-tight truncate">{title}</h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-white/85 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
}
