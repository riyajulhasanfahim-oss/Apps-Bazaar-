import { cn } from '../../utils/cn';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'on-pink' | 'on-white';
  className?: string;
}

export function BrandLogo({ size = 'md', variant = 'on-pink', className }: BrandLogoProps) {
  const dims =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-12 h-12';

  const circleFill = variant === 'on-pink' ? '#FFFFFF' : '#FFEBF4';
  const playBg = '#E60073';
  const streakColor = variant === 'on-pink' ? '#FFFFFF' : '#E60073';

  return (
    <div className={cn('relative inline-flex items-center justify-center shrink-0', dims, className)}>
      <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" aria-hidden="true">
        <defs>
          <linearGradient id="avePlayGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF2C91" />
            <stop offset="100%" stopColor="#C80064" />
          </linearGradient>
        </defs>
        <circle cx="35" cy="32" r="24" fill={circleFill} />
        <circle cx="35" cy="32" r="16" fill="url(#avePlayGrad)" />
        <path d="M31 24.5 L43.5 32 L31 39.5 Z" fill="#FFFFFF" strokeLinejoin="round" />
        {/* Speed streak lines matching reference emblem */}
        <rect x="3" y="23" width="12" height="3.2" rx="1.6" fill={streakColor} opacity="0.95" />
        <rect x="6" y="30.5" width="14" height="3.2" rx="1.6" fill={streakColor} />
        <rect x="2" y="38" width="11" height="3.2" rx="1.6" fill={streakColor} opacity="0.9" />
        <circle cx="19" cy="24.6" r="1.8" fill={playBg} />
        <circle cx="17" cy="39.6" r="1.8" fill={playBg} />
      </svg>
    </div>
  );
}
