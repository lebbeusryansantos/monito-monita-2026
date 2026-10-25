'use client';

import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-8 sm:mt-16 border-t border-[#e5ded3] bg-white/85 backdrop-blur-xs text-stone-600 py-8 sm:py-10 px-4 sm:px-6 pb-24 sm:pb-10 transition-colors">
      <div className="max-w-4xl mx-auto flex flex-col items-center text-center space-y-4">
        {/* Title & Edition Badge */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="font-extrabold text-stone-900 text-base sm:text-lg tracking-tight">
            Monito Monita 2026
          </span>
          <span className="bg-emerald-100 text-[#0f4c3a] text-xs font-bold px-2.5 py-0.5 rounded-full border border-emerald-300">
            Pamilya Edition
          </span>
        </div>

        {/* Primary Tagline */}
        <p className="text-xs sm:text-sm text-stone-700 italic font-medium">
          A little something, a lot of love. 🎁
        </p>

        {/* Gift Budget & Participants Summary */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-stone-600">
          <span>₱500 Gift Budget</span>
          <span className="text-stone-300">·</span>
          <span>29 Participants</span>
          <span className="text-stone-300">·</span>
          <span>Family Gift Exchange</span>
        </div>

        {/* Secondary Warm Tagline */}
        <p className="text-[11px] sm:text-xs text-stone-500 italic max-w-md leading-relaxed">
          Keeping the tradition alive, one thoughtful gift at a time.
        </p>

        {/* Subtle Divider */}
        <div className="w-16 h-px bg-stone-200 my-1" />

        {/* Creator Credit & Copyright */}
        <div className="space-y-1 text-center">
          <p className="text-xs text-stone-700 font-medium">
            Made with ❤️ by Ryan Santos
          </p>
          <p className="text-[11px] text-stone-400">
            © 2026 Monito Monita · Pamilya Edition
          </p>
        </div>
      </div>
    </footer>
  );
};
