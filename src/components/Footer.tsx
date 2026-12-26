'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Award, BookOpen, ClipboardList, History, Info } from 'lucide-react';
import { FestiveDivider, ParolStarIcon } from './FestiveDecor';
import { POST_CHRISTMAS_EVALUATION_URL } from '../lib/constants/links';

export const Footer: React.FC = () => {
  return (
    <footer className="relative mt-8 sm:mt-16 border-t border-[#e5d9c5] bg-[#FFFDF9]/95 backdrop-blur-xs text-stone-600 overflow-hidden transition-colors">
      {/* Subtle festive evergreen, gold, and burgundy top accent hairline */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#0f4c3a]/85 via-[#d97706]/80 to-[#991b1b]/85"
      />

      <div className="max-w-4xl mx-auto py-8 sm:py-10 px-4 sm:px-6 pb-10 flex flex-col items-center text-center space-y-4">
        {/* Title & Edition Badge */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <ParolStarIcon className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-extrabold text-stone-900 text-base sm:text-lg tracking-tight">
            Monito Monita 2026
          </span>
          <span className="bg-emerald-50 text-[#0f4c3a] text-xs font-bold px-2.5 py-0.5 rounded-full border border-emerald-200/90">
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
          <span className="text-amber-500/80" aria-hidden="true">✦</span>
          <span>31 Participants</span>
          <span className="text-amber-500/80" aria-hidden="true">✦</span>
          <span>Family Gift Exchange</span>
        </div>

        {/* Permanent Public Pages Navigation */}
        <nav
          aria-label="Footer Navigation"
          className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-1"
        >
          <Link
            href="/christmas-exhibit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-[#0f4c3a] hover:text-white bg-emerald-50 hover:bg-[#0f4c3a] border border-emerald-200 hover:border-[#0f4c3a] transition-colors"
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span>Christmas 2026 Exhibit</span>
          </Link>
          <a
            href={POST_CHRISTMAS_EVALUATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-stone-700 hover:text-[#0f4c3a] bg-[#FAF6EE] hover:bg-emerald-50 border border-[#e5d9c5] hover:border-emerald-300 transition-colors"
          >
            <ClipboardList className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Post-Christmas Evaluation</span>
            <ArrowUpRight className="w-3 h-3 text-stone-400 shrink-0" />
          </a>
          <Link
            href="/rules"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-stone-700 hover:text-[#0f4c3a] bg-[#FAF6EE] hover:bg-emerald-50 border border-[#e5d9c5] hover:border-emerald-300 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Rulebook</span>
          </Link>
          <Link
            href="/updates"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-stone-700 hover:text-[#0f4c3a] bg-[#FAF6EE] hover:bg-emerald-50 border border-[#e5d9c5] hover:border-emerald-300 transition-colors"
          >
            <History className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" />
            <span>Updates &amp; Change History</span>
          </Link>
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-stone-700 hover:text-[#0f4c3a] bg-[#FAF6EE] hover:bg-emerald-50 border border-[#e5d9c5] hover:border-emerald-300 transition-colors"
          >
            <Info className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" />
            <span>About</span>
          </Link>
        </nav>

        {/* Secondary Warm Tagline */}
        <p className="text-[11px] sm:text-xs text-stone-500 italic max-w-md leading-relaxed">
          Keeping the tradition alive, one thoughtful gift at a time.
        </p>

        {/* Subtle Festive Star Divider */}
        <FestiveDivider className="my-0.5" />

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
