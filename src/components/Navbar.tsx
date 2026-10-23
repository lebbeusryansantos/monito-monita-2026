'use client';

import React from 'react';
import { Gift, ShieldCheck, UserCheck, Sparkles, LogOut } from 'lucide-react';
import { Participant } from '../types';

interface NavbarProps {
  activeTab: 'catalog' | 'submit' | 'organizer';
  setActiveTab: (tab: 'catalog' | 'submit' | 'organizer') => void;
  currentParticipant: Participant | null;
  onLogout: () => void;
  pendingCount: number;
  approvedCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentParticipant,
  onLogout,
  pendingCount,
  approvedCount,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5ded3] shadow-xs">
      {/* Top Festive Announcement Bar */}
      <div className="bg-[#0f4c3a] text-amber-200 text-xs py-1.5 px-4 font-medium tracking-wide flex items-center justify-between">
        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
          <span>
            <strong>Monito Monita 2026</strong> • Cap: <strong>₱500.00</strong> • Lockout: <strong>Dec 24</strong> • Revelation: <strong>Dec 25</strong>
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-emerald-100 text-xs">
          <span>Physical Draw Preserved</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">Organized Family Edition</span>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div
            onClick={() => setActiveTab('catalog')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#991b1b] to-[#7f1d1d] flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
              <Gift className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-stone-900 tracking-tight">
                  Monito Monita
                </span>
                <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-amber-300">
                  2026
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium">
                Pamilya Christmas Gift Exchange
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setActiveTab('catalog')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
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
              onClick={() => setActiveTab('submit')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeTab === 'submit'
                  ? 'bg-[#991b1b] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>{currentParticipant ? currentParticipant.name : 'My Wishlist'}</span>
              {currentParticipant?.activeWishlist?.status === 'pending' && (
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('organizer')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeTab === 'organizer'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span className="hidden md:inline">Organizer</span>
              <span className="md:hidden">Admin</span>
              {pendingCount > 0 && (
                <span className="bg-amber-500 text-stone-900 text-xs px-1.5 py-0.2 rounded-full font-bold">
                  {pendingCount}
                </span>
              )}
            </button>
          </nav>

          {/* Current Participant Profile / Quick Status */}
          {currentParticipant && (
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
                className="p-1.5 text-stone-400 hover:text-rose-700 hover:bg-stone-100 rounded-md transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
