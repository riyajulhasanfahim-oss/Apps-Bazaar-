interface TableSkeletonProps {
  rows?: number;
  cols?: number;
}

export function TableSkeleton({ rows = 5, cols = 6 }: TableSkeletonProps) {
  return (
    <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden animate-pulse">
      <div className="h-11 bg-[#FDF7FA] border-b border-[#F4DCE8]" />
      <div className="divide-y divide-[#F6E3ED]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="px-5 py-3.5 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div key={cIdx} className="h-4 rounded-md bg-[#F6E3ED]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
