import React from 'react';
import { Search } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface FilterOption {
  value: string;
  label: string;
}

interface DataTableToolbarProps {
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder: string;
  filters?: FilterOption[];
  activeFilter?: string;
  onFilterChange?: (val: string) => void;
  rightSlot?: React.ReactNode;
}

export function DataTableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filters,
  activeFilter,
  onFilterChange,
  rightSlot,
}: DataTableToolbarProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#F0D6E4] rounded-2xl p-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8C7583] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm text-[#1D1219] placeholder:text-[#96818D] focus:outline-none focus:border-[#E60073] focus:bg-white transition-colors"
          />
        </div>

        {filters && filters.length > 0 && onFilterChange && (
          <div className="flex items-center gap-1 p-1 bg-[#FDF2F8] rounded-xl overflow-x-auto">
            {filters.map((option) => {
              const active = option.value === activeFilter;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onFilterChange(option.value)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    active
                      ? 'bg-[#E60073] text-white shadow-xs'
                      : 'text-[#665560] hover:text-[#1D1219]'
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}
