import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PromoBanner() {
  return (
    <div className="relative overflow-hidden rounded-[22px] banner-gradient px-4 py-4 sm:px-6 sm:py-5 text-white shadow-[0_10px_26px_rgba(190,0,96,0.24)]">
      {/* Decorative subtle radial glow */}
      <div
        className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#FF6BB3]/30 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-8 -bottom-10 w-36 h-36 rounded-full bg-[#6B0078]/35 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative flex items-center justify-between gap-3 sm:gap-5">
        {/* Left Phone + Coins SVG Artwork matching screenshot */}
        <div className="w-[122px] sm:w-[148px] shrink-0">
          <svg viewBox="0 0 160 122" className="w-full h-auto drop-shadow-md" aria-hidden="true">
            <defs>
              <linearGradient id="phoneBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6D28D9" />
                <stop offset="100%" stopColor="#311068" />
              </linearGradient>
              <linearGradient id="phoneScreen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FF3B9A" />
                <stop offset="100%" stopColor="#9D174D" />
              </linearGradient>
              <linearGradient id="goldCoin" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>

            {/* Floating gold coins */}
            <circle cx="16" cy="40" r="8" fill="url(#goldCoin)" />
            <text x="16" y="43.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#92400E">৳</text>
            <circle cx="116" cy="24" r="11" fill="url(#goldCoin)" />
            <text x="116" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#92400E">৳</text>
            <circle cx="136" cy="52" r="7" fill="url(#goldCoin)" />
            <text x="136" y="55" textAnchor="middle" fontSize="8" fontWeight="700" fill="#92400E">৳</text>

            {/* Tilted Smartphone */}
            <g transform="rotate(-11 72 62)">
              <rect x="34" y="10" width="72" height="104" rx="14" fill="url(#phoneBody)" stroke="#A78BFA" strokeWidth="2.5" />
              <rect x="40" y="16" width="60" height="92" rx="10" fill="url(#phoneScreen)" />
              <circle cx="70" cy="60" r="18" fill="#FFFFFF" fillOpacity="0.22" />
              <circle cx="70" cy="60" r="14" fill="#FF2C91" stroke="#FFFFFF" strokeWidth="1.5" />
              <path d="M66 53.5 L77 60 L66 66.5 Z" fill="#FFFFFF" />
            </g>

            {/* Left Coin Stack */}
            <ellipse cx="26" cy="108" rx="16" ry="5" fill="#B45309" />
            <rect x="10" y="96" width="32" height="12" fill="url(#goldCoin)" />
            <ellipse cx="26" cy="96" rx="16" ry="5" fill="#FEF08A" />
            <rect x="10" y="84" width="32" height="12" fill="url(#goldCoin)" />
            <ellipse cx="26" cy="84" rx="16" ry="5" fill="#FEF08A" />
            <rect x="10" y="72" width="32" height="12" fill="url(#goldCoin)" />
            <ellipse cx="26" cy="72" rx="16" ry="5" fill="#FEF08A" />

            {/* Front lower coin stack */}
            <ellipse cx="48" cy="112" rx="14" ry="4.5" fill="#B45309" />
            <rect x="34" y="102" width="28" height="10" fill="url(#goldCoin)" />
            <ellipse cx="48" cy="102" rx="14" ry="4.5" fill="#FEF08A" />
            <rect x="34" y="93" width="28" height="9" fill="url(#goldCoin)" />
            <ellipse cx="48" cy="93" rx="14" ry="4.5" fill="#FEF08A" />

            {/* Pointing hand accent */}
            <path
              d="M84 72 C88 68 95 72 103 80 L124 96 L112 114 L92 98 C86 92 80 86 84 72 Z"
              fill="#FDBA8C"
              stroke="#EA8C55"
              strokeWidth="1.2"
            />
            <path d="M114 93 L142 115 L128 122 L106 105 Z" fill="#2563EB" />
          </svg>
        </div>

        {/* Right Bengali Copy & CTA */}
        <div className="flex-1 min-w-0 text-right flex flex-col items-end">
          <p className="text-[20px] sm:text-[24px] font-bold leading-tight text-white">
            বিজ্ঞাপন দেখুন
          </p>
          <p className="text-[21px] sm:text-[26px] font-extrabold leading-tight text-[#FFE033] drop-shadow-sm mt-0.5">
            পয়সা উপার্জন করুন!
          </p>
          <Link
            to="/watch-ads"
            className="mt-3 inline-flex items-center justify-center gap-1 bg-gradient-to-b from-[#FFE64D] to-[#F5B800] hover:brightness-105 active:scale-[0.98] transition-all text-[#1D1219] font-bold text-sm sm:text-[15px] px-4 sm:px-5 min-h-[40px] rounded-full shadow-[0_6px_16px_rgba(0,0,0,0.22)] border-2 border-white/80 whitespace-nowrap shrink-0"
          >
            <span>এখনই শুরু করুন</span>
            <ChevronRight className="w-4 h-4 stroke-[2.8]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
