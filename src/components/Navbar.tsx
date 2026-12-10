'use client';

import React from 'react';
import Link from 'next/link';
import { Gift, ShieldCheck, UserCheck, Sparkles, LogOut, BookOpen, History } from 'lucide-react';
import { Participant } from '../types';
import { SUBMISSION_DEADLINE_MONTH_DAY } from '../lib/constants/deadline';

interface NavbarProps {
  activeTab: 'catalog' | 'submit' | 'organizer';
  setActiveTab: (tab: 'catalog' | 'submit' | 'organizer') => void;
  currentParticipant: Participant | null;
  onLogout: () => void;
  onOpenMyWishlist?: () => void;
  pendingCount: number;
  approvedCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentParticipant,
  onLogout,
  onOpenMyWishlist,
  pendingCount,
  approvedCount,
}) => {
  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5ded3] shadow-xs">
        {/* Top Festive Announcement Bar - Fully responsive, zero horizontal overflow */}
        <div className="bg-[#0f4c3a] text-amber-200 text-[11px] sm:text-xs py-1.5 px-3 sm:px-4 font-medium tracking-wide flex items-center justify-between overflow-hidden">
          <div className="flex items-center gap-1.5 sm:gap-2 mx-auto sm:mx-0 truncate">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse shrink-0" />
            <span className="truncate">
              <strong>Monito Monita 2026</strong> • Cap: <strong>₱500</strong> • <span className="hidden xs:inline">Deadline: <strong>{SUBMISSION_DEADLINE_MONTH_DAY}</strong> • </span>Revelation: <strong>Dec 25</strong>
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-emerald-100 text-xs shrink-0">
            <span>Physical Draw Preserved</span>
            <span>•</span>
            <span className="text-amber-300 font-semibold">Organized Family Edition</span>
          </div>
        </div>

        {/* Main Navigation Bar */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
            {/* Logo & Brand */}
            <div
              onClick={() => setActiveTab('catalog')}
              className="flex items-center gap-2 sm:gap-3 cursor-pointer group min-w-0"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#991b1b] to-[#7f1d1d] flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform shrink-0">
                <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-amber-200" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base sm:text-lg text-stone-900 tracking-tight whitespace-nowrap">
                    Monito Monita
                  </span>
                  <span className="bg-amber-100 text-amber-800 text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.2 rounded-full border border-amber-300 shrink-0">
                    2026
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-stone-500 font-medium truncate hidden sm:block">
                  Pamilya Christmas Gift Exchange
                </p>
              </div>
            </div>

            {/* Desktop & Tablet Navigation Tabs (>= sm) */}
            <nav className="hidden sm:flex items-center gap-1 sm:gap-2">
              <button
                onClick={() => setActiveTab('catalog')}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-[#0f4c3a] text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                }`}
              >
                <Gift className="w-4 h-4" />
                <span>Wishlists</span>
                <span
                  className={`text-xs px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'catalog'
                      ? 'bg-emerald-800 text-amber-200'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {approvedCount}
                </span>
              </button>

              <button
                onClick={() => (onOpenMyWishlist ? onOpenMyWishlist() : setActiveTab('submit'))}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer max-w-[220px] md:max-w-none ${
                  activeTab === 'submit'
                    ? 'bg-[#991b1b] text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {currentParticipant
                    ? currentParticipant.activeWishlist
                      ? 'Edit My Wish'
                      : 'Submit Wish'
                    : 'My Wishlist'}
                </span>
                {currentParticipant && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      activeTab === 'submit' ? 'bg-rose-900 text-rose-200' : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {currentParticipant.name.split(' ')[0]}
                  </span>
                )}
              </button>

              <Link
                href="/rules"
                className="flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer text-stone-600 hover:text-stone-900 hover:bg-stone-100"
              >
                <BookOpen className="w-4 h-4 text-amber-600" />
                <span>Rulebook</span>
              </Link>

              <Link
                href="/updates"
                className="hidden md:flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer text-stone-600 hover:text-stone-900 hover:bg-stone-100"
              >
                <History className="w-4 h-4 text-[#0f4c3a]" />
                <span>Updates</span>
              </Link>

              <button
                onClick={() => setActiveTab('organizer')}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'organizer'
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span className="hidden md:inline">Organizer</span>
                <span className="md:hidden">Admin</span>
              </button>
            </nav>

            {/* Desktop Participant Profile / Quick Status */}
            {currentParticipant ? (
              <div className="hidden lg:flex items-center gap-2 pl-3 border-l border-stone-200 text-xs">
                <div className="text-right">
                  <span className="font-semibold text-stone-800 block">
                    {currentParticipant.name}
                  </span>
                  <span className="text-stone-500 text-[11px]">
                    {currentParticipant.groupName}
                  </span>
                </div>
                <button
                  onClick={onLogout}
                  title="Switch Participant"
                  className="p-1.5 text-stone-400 hover:text-rose-700 hover:bg-stone-100 rounded-md transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : null}

            {/* Mobile Header Quick User Pill (< sm) */}
            <div className="flex sm:hidden items-center gap-1.5">
              {currentParticipant ? (
                <div className="flex items-center gap-1 bg-stone-100 px-2 py-1 rounded-lg border border-stone-200">
                  <span className="text-xs font-bold text-stone-800 max-w-[90px] truncate">
                    {currentParticipant.name.split(' ')[0]}
                  </span>
                  <button
                    onClick={onLogout}
                    title="Switch Participant"
                    className="p-1 text-stone-400 hover:text-rose-700 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setActiveTab('submit')}
                  className="px-2.5 py-1 bg-[#991b1b] text-white text-xs font-bold rounded-lg shadow-2xs flex items-center gap-1 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Fixed Navigation Dock (< sm) - Thumb-friendly, never overflows */}
      <nav
        aria-label="Mobile Navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#e5ded3] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-2 py-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-4 gap-1">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
              activeTab === 'catalog'
                ? 'text-[#0f4c3a] bg-emerald-50/90 font-bold'
                : 'text-stone-500 hover:text-stone-900 font-medium'
            }`}
          >
            <div className="relative">
              <Gift className="w-5 h-5" />
              <span className="absolute -top-1 -right-2.5 bg-[#0f4c3a] text-amber-200 text-[10px] font-bold px-1.5 rounded-full border border-white">
                {approvedCount}
              </span>
            </div>
            <span className="text-[11px] mt-1 font-semibold">Wishlists</span>
          </button>

          <button
            onClick={() => (onOpenMyWishlist ? onOpenMyWishlist() : setActiveTab('submit'))}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
              activeTab === 'submit'
                ? 'text-[#991b1b] bg-rose-50/90 font-bold'
                : 'text-stone-500 hover:text-stone-900 font-medium'
            }`}
          >
            <div className="relative">
              <UserCheck className="w-5 h-5" />
              {currentParticipant?.activeWishlist && (
                <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white"></span>
              )}
            </div>
            <span className="text-[11px] mt-1 font-semibold truncate max-w-[80px]">
              {currentParticipant
                ? currentParticipant.activeWishlist
                  ? 'Edit Wish'
                  : 'Submit Wish'
                : 'My Wishlist'}
            </span>
          </button>

          <Link
            href="/rules"
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer text-stone-500 hover:text-stone-900 font-medium"
          >
            <BookOpen className="w-5 h-5 text-amber-600" />
            <span className="text-[11px] mt-1 font-semibold">Rulebook</span>
          </Link>

          <button
            onClick={() => setActiveTab('organizer')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
              activeTab === 'organizer'
                ? 'text-stone-950 bg-stone-100 font-bold'
                : 'text-stone-500 hover:text-stone-900 font-medium'
            }`}
          >
            <ShieldCheck className="w-5 h-5 text-amber-500" />
            <span className="text-[11px] mt-1 font-semibold">Organizer</span>
          </button>
        </div>
      </nav>
    </>
  );
};
