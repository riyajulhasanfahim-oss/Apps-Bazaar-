export function ClapperPlayIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <defs>
        <linearGradient id="qaPink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF3B9A" />
          <stop offset="100%" stopColor="#D6006B" />
        </linearGradient>
      </defs>
      <rect x="7" y="16" width="34" height="24" rx="5" fill="url(#qaPink)" />
      <path d="M8 16 L40 16 L39 10 C38.6 8.3 37 7.5 35.3 7.8 L9.8 11.8 C8.2 12.1 7.4 13.7 8 16 Z" fill="#C4005F" />
      <path d="M15 11 L19 15.5 M24 9.7 L28 15.5 M33 8.4 L36.5 15.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M21 23 L31 28.5 L21 34 Z" fill="#FFFFFF" />
    </svg>
  );
}

export function SurveyChecklistIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <rect x="11" y="9" width="26" height="32" rx="4.5" fill="#16A34A" />
      <rect x="14" y="13" width="20" height="24" rx="2.5" fill="#22C55E" />
      <rect x="18" y="6" width="12" height="6" rx="3" fill="#FACC15" />
      <path d="M17 20 L19 22 L22.5 18.5" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="25" y1="20.5" x2="31" y2="20.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M17 26.5 L19 28.5 L22.5 25" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="25" y1="27" x2="31" y2="27" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M17 33 L19 35 L22.5 31.5" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="25" y1="33.5" x2="31" y2="33.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function GiftBonusIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <rect x="10" y="21" width="28" height="19" rx="4" fill="#E60073" />
      <rect x="8" y="15" width="32" height="7" rx="3" fill="#FF2C91" />
      <rect x="21.5" y="15" width="5" height="25" fill="#FACC15" />
      <path d="M24 15 C20 8 13 9 14 14 C15 16 20 15.5 24 15 Z" fill="#FF4DA6" stroke="#D10067" strokeWidth="1.2" />
      <path d="M24 15 C28 8 35 9 34 14 C33 16 28 15.5 24 15 Z" fill="#FF4DA6" stroke="#D10067" strokeWidth="1.2" />
    </svg>
  );
}

export function BlueWalletIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <defs>
        <linearGradient id="qaBlueWallet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <path d="M11 16 L32 10 C34 9.5 36 11 36 13 L36 18 L11 18 Z" fill="#60A5FA" />
      <rect x="8" y="15" width="32" height="24" rx="6" fill="url(#qaBlueWallet)" />
      <rect x="29" y="23" width="12" height="8" rx="4" fill="#93C5FD" />
      <circle cx="34" cy="27" r="2" fill="#1E3A8A" />
    </svg>
  );
}

export function PinkWalletIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="balPinkWallet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF2C91" />
          <stop offset="100%" stopColor="#D10068" />
        </linearGradient>
      </defs>
      <path d="M10 15 L31 9 C33.5 8.4 36 10 36 12.5 L36 17 L10 17 Z" fill="#FF6BB3" />
      <rect x="7" y="14" width="33" height="25" rx="6.5" fill="url(#balPinkWallet)" />
      <rect x="29" y="22.5" width="12.5" height="8.5" rx="4.25" fill="#FF8AC2" />
      <circle cx="34" cy="26.75" r="2.1" fill="#A60052" />
    </svg>
  );
}

export function ReferralsGroupIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <circle cx="14" cy="19" r="4.5" fill="#7C3AED" />
      <path d="M7 33 C7 27.5 10.5 25 14 25 C17.5 25 20 27.5 20 33 Z" fill="#7C3AED" />
      <circle cx="34" cy="19" r="4.5" fill="#6D28D9" />
      <path d="M28 33 C28 27.5 30.5 25 34 25 C37.5 25 41 27.5 41 33 Z" fill="#6D28D9" />
      <circle cx="24" cy="16" r="5.5" fill="#4F46E5" />
      <path d="M14.5 35 C14.5 28.5 18.5 24.5 24 24.5 C29.5 24.5 33.5 28.5 33.5 35 Z" fill="#4F46E5" />
    </svg>
  );
}

export function EarningsChartIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <rect x="9" y="27" width="7" height="12" rx="2" fill="#22C55E" />
      <rect x="20" y="21" width="7" height="18" rx="2" fill="#16A34A" />
      <rect x="31" y="15" width="7" height="24" rx="2" fill="#2563EB" />
      <path
        d="M9 22 L19 16 L26 18 L37 9"
        stroke="#F59E0B"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M32.5 8.5 L38 8.5 L37.5 14" stroke="#F59E0B" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SupportHeadsetIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <path d="M12 24 C12 16 17.5 10.5 24 10.5 C30.5 10.5 36 16 36 24" stroke="#1D4ED8" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <rect x="8.5" y="21" width="6.5" height="11" rx="3.2" fill="#2563EB" />
      <rect x="33" y="21" width="6.5" height="11" rx="3.2" fill="#2563EB" />
      <circle cx="24" cy="24" r="7" fill="#93C5FD" />
      <path d="M35 31 C35 35.5 31.5 37.5 26 37.5" stroke="#1D4ED8" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      <circle cx="24.5" cy="37.5" r="2.5" fill="#1D4ED8" />
    </svg>
  );
}

export function SettingsGearIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <defs>
        <linearGradient id="qaGearPink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF2C91" />
          <stop offset="100%" stopColor="#C80064" />
        </linearGradient>
      </defs>
      <path
        d="M21 8 H27 L28.2 12.6 C29.5 13 30.7 13.6 31.8 14.3 L36.1 12.1 L40.3 16.3 L38.1 20.6 C38.8 21.7 39.4 22.9 39.8 24.2 L44.4 25.4 V31.4 L39.8 32.6 C39.4 33.9 38.8 35.1 38.1 36.2 L40.3 40.5 L36.1 44.7 L31.8 42.5 C30.7 43.2 29.5 43.8 28.2 44.2 L27 48.8 H21 L19.8 44.2 C18.5 43.8 17.3 43.2 16.2 42.5 L11.9 44.7 L7.7 40.5 L9.9 36.2 C9.2 35.1 8.6 33.9 8.2 32.6 L3.6 31.4 V25.4 L8.2 24.2 C8.6 22.9 9.2 21.7 9.9 20.6 L7.7 16.3 L11.9 12.1 L16.2 14.3 C17.3 13.6 18.5 13 19.8 12.6 Z"
        transform="translate(0 -4.4)"
        fill="url(#qaGearPink)"
      />
      <circle cx="24" cy="24" r="6.5" fill="#FFF0F7" />
    </svg>
  );
}
