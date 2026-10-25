'use client';

import React from 'react';
import { Sparkles, Shield, Heart } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-8 sm:mt-16 border-t border-[#e5ded3] bg-white/80 backdrop-blur-xs text-stone-600 text-xs py-6 sm:py-8 px-3 sm:px-6 pb-24 sm:pb-8">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
        {/* Memorandum Homage */}
        <div className="space-y-1">
          <div className="flex items-center justify-center md:justify-start gap-2 text-stone-900 font-bold text-sm">
            <span>MEMORANDUM: GENERAL DIRECTIVE 2026-01</span>
            <span className="bg-amber-100 text-amber-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-amber-300">
              OFFICIAL
            </span>
          </div>
          <p className="text-stone-500 text-[11px] max-w-xl leading-relaxed">
            "Punctuality is a baseline requirement for adulthood. Keep the database clean. Formatting errors will not be tolerated. Govern yourselves accordingly." — <em>The Management</em>
          </p>
        </div>

        {/* System & Family info */}
        <div className="text-right space-y-1">
          <div className="flex items-center justify-center md:justify-end gap-1.5 font-bold text-stone-800">
            <span>Monito Monita 2026</span>
            <span>•</span>
            <span className="text-[#0f4c3a]">Pamilya Edition</span>
          </div>
          <p className="text-[11px] text-stone-400">
            Subsidized Budget: ₱500 • Locked Participant Roster • Physical Draw Retained
          </p>
        </div>
      </div>
    </footer>
  );
};
