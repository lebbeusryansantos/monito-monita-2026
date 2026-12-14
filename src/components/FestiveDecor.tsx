'use client';

import React from 'react';

/**
 * Small warm Filipino parol-inspired star emblem (purely decorative).
 */
export const ParolStarIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M12 2.25L14.35 8.55L20.9 9.15L15.8 13.45L17.45 19.95L12 16.4L6.55 19.95L8.2 13.45L3.1 9.15L9.65 8.55L12 2.25Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="11.75" r="2.1" fill="currentColor" />
  </svg>
);

/**
 * Delicate pine branch and holly berry corner sprig (purely decorative).
 */
export const PineCornerSprig: React.FC<{ className?: string; flip?: boolean }> = ({
  className = 'w-24 h-24',
  flip = false,
}) => (
  <svg
    viewBox="0 0 120 90"
    fill="none"
    aria-hidden="true"
    className={`${className} ${flip ? '-scale-x-100' : ''}`}
  >
    {/* Main curving pine stem */}
    <path
      d="M6 12C28 16 54 28 84 44"
      stroke="#0f4c3a"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeOpacity="0.45"
    />
    {/* Pine needles */}
    <path
      d="M20 15L14 30M26 17L24 34M36 21L30 39M45 25L43 43M55 30L51 48M66 35L63 52M75 40L75 55M28 16L42 9M40 22L56 14M53 28L69 22M66 35L82 30"
      stroke="#0f4c3a"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeOpacity="0.38"
    />
    {/* Subtle secondary golden leaf accent */}
    <path
      d="M14 26C24 38 38 48 56 58"
      stroke="#b45309"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeOpacity="0.32"
    />
    {/* Three small burgundy berries */}
    <circle cx="30" cy="24" r="3.4" fill="#991b1b" fillOpacity="0.72" />
    <circle cx="37" cy="29" r="3" fill="#991b1b" fillOpacity="0.62" />
    <circle cx="25" cy="30" r="2.7" fill="#b91c1c" fillOpacity="0.58" />
    {/* Tiny golden star accent */}
    <path
      d="M94 26L95.4 29.6L99 31L95.4 32.4L94 36L92.6 32.4L89 31L92.6 29.6L94 26Z"
      fill="#d97706"
      fillOpacity="0.55"
    />
  </svg>
);

/**
 * Calm golden & evergreen festive horizontal divider with a centered star.
 */
export const FestiveDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`flex items-center justify-center gap-2.5 ${className}`}
  >
    <span className="h-px w-12 sm:w-16 bg-gradient-to-r from-transparent via-amber-500/50 to-amber-600/60" />
    <span className="w-1.5 h-1.5 rounded-full bg-[#991b1b]/55" />
    <ParolStarIcon className="w-4 h-4 text-amber-600" />
    <span className="w-1.5 h-1.5 rounded-full bg-[#0f4c3a]/55" />
    <span className="h-px w-12 sm:w-16 bg-gradient-to-l from-transparent via-amber-500/50 to-amber-600/60" />
  </div>
);

/**
 * Subtle corner watermark ornament for the two homepage cards (low contrast, non-distracting).
 */
export const CardCornerOrnament: React.FC<{ variant: 'gift' | 'ornament'; className?: string }> = ({
  variant,
  className = 'w-28 h-28',
}) => {
  if (variant === 'gift') {
    return (
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true" className={className}>
        <rect x="20" y="42" width="60" height="44" rx="7" stroke="currentColor" strokeWidth="2.5" />
        <rect x="16" y="30" width="68" height="14" rx="5" stroke="currentColor" strokeWidth="2.5" />
        <path d="M50 30V86" stroke="currentColor" strokeWidth="2.5" />
        <path
          d="M50 30C42 28 33 23 35 16C37 10 46 14 50 30ZM50 30C58 28 67 23 65 16C63 10 54 14 50 30Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100" fill="none" aria-hidden="true" className={className}>
      <path d="M50 8V22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="43" y="22" width="14" height="7" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="50" cy="58" r="29" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M23 53C33 48 41 58 50 53C59 48 67 58 77 53"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M50 38L52.2 44L58 46.2L52.2 48.4L50 54.2L47.8 48.4L42 46.2L47.8 44L50 38Z"
        fill="currentColor"
        fillOpacity="0.35"
      />
    </svg>
  );
};
