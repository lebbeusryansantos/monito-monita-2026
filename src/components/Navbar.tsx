'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Gift,
  ShieldCheck,
  UserCheck,
  Sparkles,
  LogOut,
  BookOpen,
  History,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import { Participant } from '../types';
import { SUBMISSION_DEADLINE_MONTH_DAY } from '../lib/constants/deadline';

interface NavbarProps {
  activeTab: 'catalog' | 'submit' | 'organizer';
  setActiveTab: (tab: 'catalog' | 'submit' | 'organizer') => void;
  currentParticipant: Participant | null;
  onLogout: () => void;
  onOpenMyWishlist?: () => void;
  pendingCount?: number;
  approvedCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentParticipant,
  onLogout,
  onOpenMyWishlist,
  approvedCount,
}) => {
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const tabletMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileHeaderRef = useRef<HTMLElement | null>(null);

  // Subtle scroll elevation when the sticky header detaches from the top
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close open dropdown/drawer on Escape key or clicking outside
  useEffect(() => {
    if (!tabletMenuOpen && !mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTabletMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (tabletMenuOpen && tabletMenuRef.current && !tabletMenuRef.current.contains(target)) {
        setTabletMenuOpen(false);
      }
      if (mobileMenuOpen && mobileHeaderRef.current && !mobileHeaderRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [tabletMenuOpen, mobileMenuOpen]);

  // Close collapsible menus cleanly if viewport resizes across breakpoints
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setTabletMenuOpen(false);
        setMobileMenuOpen(false);
      } else if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      } else {
        setTabletMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const closeMenus = () => {
    setTabletMenuOpen(false);
    setMobileMenuOpen(false);
  };

  const handleSelectCatalog = () => {
    closeMenus();
    setActiveTab('catalog');
  };

  const handleSelectWishlist = () => {
    closeMenus();
    if (onOpenMyWishlist) {
      onOpenMyWishlist();
    } else {
      setActiveTab('submit');
    }
  };

  const handleSelectOrganizer = () => {
    closeMenus();
    setActiveTab('organizer');
  };

  const handleSwitchParticipant = () => {
    closeMenus();
    onLogout();
  };

  const myWishlistLabel = currentParticipant
    ? currentParticipant.activeWishlist
      ? 'Edit My Wish'
      : 'Submit Wish'
    : 'My Wishlist';

  const mobileQuickLabel = currentParticipant
    ? currentParticipant.activeWishlist
      ? 'Edit Wish'
      : 'Submit'
    : 'My Wish';

  const isSecondaryActive = activeTab === 'organizer';

  return (
    <>
      {/* Top Festive Announcement Bar — scrolls away naturally so sticky nav stays compact */}
      <div className="bg-[#0f4c3a] text-amber-200 text-[11px] sm:text-xs py-1.5 px-3 sm:px-6 font-medium tracking-wide flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto md:mx-0 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            <strong>Monito Monita 2026</strong> • Cap: <strong>₱500</strong> •{' '}
            <span className="hidden sm:inline">
              Deadline: <strong>{SUBMISSION_DEADLINE_MONTH_DAY}</strong> •{' '}
            </span>
            Revelation: <strong>Dec 25</strong>
          </span>
        </div>
        <div className="hidden md:flex items-center gap-3 text-emerald-100 text-xs shrink-0">
          <span>Physical Draw Preserved</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">Organized Family Edition</span>
        </div>
      </div>

      {/* Unified Sticky Top Navigation Bar (Desktop, Tablet / iPad, Mobile) */}
      <header
        ref={mobileHeaderRef}
        className={`sticky top-0 z-40 border-b border-[#e5ded3] transition-shadow duration-200 ${
          isScrolled
            ? 'bg-white/98 backdrop-blur-md shadow-md'
            : 'bg-white/95 backdrop-blur-md shadow-xs'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
            {/* Left: Brand Identity (Protected with shrink-0 so it never collides with nav items) */}
            <button
              type="button"
              onClick={handleSelectCatalog}
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group shrink-0 text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] rounded-xl py-1 pr-1"
              aria-label="Monito Monita 2026 — Go to Family Catalog"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-xl bg-gradient-to-br from-[#991b1b] to-[#7f1d1d] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-amber-200" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[15px] sm:text-base lg:text-lg text-stone-900 tracking-tight whitespace-nowrap">
                    Monito Monita
                  </span>
                  <span className="bg-amber-100 text-amber-800 text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full border border-amber-300 shrink-0 leading-none">
                    2026
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 font-medium whitespace-nowrap hidden md:block lg:hidden xl:block mt-0.5">
                  Pamilya Christmas Gift Exchange
                </p>
              </div>
            </button>

            {/* ===================================================================== */}
            {/* DESKTOP & iPAD LANDSCAPE NAVIGATION (lg: >= 1024px)                   */}
            {/* ===================================================================== */}
            <div className="hidden lg:flex items-center gap-2 xl:gap-3 shrink-0">
              <nav aria-label="Primary Navigation" className="flex items-center gap-1 xl:gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectCatalog}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'catalog'
                      ? 'bg-[#0f4c3a] text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>Wishlists</span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full font-bold leading-none ${
                      activeTab === 'catalog'
                        ? 'bg-emerald-800 text-amber-200'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {approvedCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleSelectWishlist}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'submit'
                      ? 'bg-[#991b1b] text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>{myWishlistLabel}</span>
                </button>

                <Link
                  href="/rules"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer text-stone-700 hover:text-stone-950 hover:bg-stone-100"
                >
                  <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Rulebook</span>
                </Link>

                <Link
                  href="/updates"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer text-stone-700 hover:text-stone-950 hover:bg-stone-100"
                >
                  <History className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                  <span>Updates</span>
                </Link>

                <button
                  type="button"
                  onClick={handleSelectOrganizer}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'organizer'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Organizer</span>
                </button>
              </nav>

              {/* Signed-In Participant Indicator (Desktop) */}
              {currentParticipant && (
                <div className="flex items-center gap-2 pl-2.5 border-l border-stone-200 text-xs shrink-0">
                  <div className="text-right leading-tight">
                    <span className="font-semibold text-stone-800 block max-w-[110px] truncate">
                      {currentParticipant.name}
                    </span>
                    <span className="text-stone-500 text-[11px] hidden xl:block max-w-[130px] truncate">
                      {currentParticipant.groupName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSwitchParticipant}
                    title="Switch Participant"
                    aria-label="Switch Participant"
                    className="p-2 text-stone-500 hover:text-rose-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* ===================================================================== */}
            {/* TABLET / iPAD PORTRAIT NAVIGATION (md: 768px - 1023px)                */}
            {/* Keeps Wishlists & My Wishlist prominent + secondary options in Menu   */}
            {/* ===================================================================== */}
            <nav
              aria-label="Tablet Navigation"
              className="hidden md:flex lg:hidden items-center gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={handleSelectCatalog}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-[#0f4c3a] text-white shadow-xs'
                    : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                }`}
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>Wishlists</span>
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full font-bold leading-none ${
                    activeTab === 'catalog'
                      ? 'bg-emerald-800 text-amber-200'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {approvedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSelectWishlist}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === 'submit'
                    ? 'bg-[#991b1b] text-white shadow-xs'
                    : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>{myWishlistLabel}</span>
              </button>

              {/* Secondary Dropdown Menu for Tablet */}
              <div ref={tabletMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setTabletMenuOpen((prev) => !prev)}
                  aria-expanded={tabletMenuOpen}
                  aria-haspopup="menu"
                  aria-controls="tablet-nav-menu"
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-sm font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                    tabletMenuOpen || isSecondaryActive
                      ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100 hover:text-stone-950'
                  }`}
                >
                  <span>More</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-150 ${
                      tabletMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {tabletMenuOpen && (
                  <div
                    id="tablet-nav-menu"
                    role="menu"
                    aria-label="More navigation options"
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#e5ded3] shadow-xl py-2 z-50"
                  >
                    <Link
                      href="/rules"
                      role="menuitem"
                      onClick={closeMenus}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-[#FAF7F2] hover:text-stone-950 transition-colors"
                    >
                      <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Rulebook</span>
                    </Link>

                    <Link
                      href="/updates"
                      role="menuitem"
                      onClick={closeMenus}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-[#FAF7F2] hover:text-stone-950 transition-colors"
                    >
                      <History className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                      <span>Updates &amp; Change History</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSelectOrganizer}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer ${
                        activeTab === 'organizer'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-700 hover:bg-[#FAF7F2] hover:text-stone-950'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Organizer Dashboard</span>
                    </button>

                    {currentParticipant && (
                      <>
                        <div className="my-1.5 border-t border-stone-200" />
                        <div className="px-4 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-stone-900 block truncate">
                              {currentParticipant.name}
                            </span>
                            <span className="text-[11px] text-stone-500 block truncate">
                              {currentParticipant.groupName}
                            </span>
                          </div>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleSwitchParticipant}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Switch</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </nav>

            {/* ===================================================================== */}
            {/* MOBILE NAVIGATION CONTROLS (< 768px: 360px - 767px)                   */}
            {/* Compact primary action + accessible Menu button (no bottom bar clash) */}
            {/* ===================================================================== */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {activeTab === 'submit' ? (
                <button
                  type="button"
                  onClick={handleSelectCatalog}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] rounded-xl bg-[#0f4c3a] text-white text-xs font-bold whitespace-nowrap shadow-2xs cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span>Wishlists</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSelectWishlist}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] rounded-xl bg-[#991b1b] text-white text-xs font-bold whitespace-nowrap shadow-2xs cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{mobileQuickLabel}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-menu"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors cursor-pointer ${
                  mobileMenuOpen
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Collapsible Navigation Drawer (< 768px) */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-menu"
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-[#e5ded3] bg-white shadow-lg"
          >
            <div className="max-w-7xl mx-auto px-3 py-3 space-y-1.5">
              <button
                type="button"
                onClick={handleSelectCatalog}
                className={`w-full flex items-center justify-between px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-[#0f4c3a] text-white'
                    : 'text-stone-800 hover:bg-[#FAF7F2]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>Family Wishlists</span>
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    activeTab === 'catalog'
                      ? 'bg-emerald-800 text-amber-200'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {approvedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSelectWishlist}
                className={`w-full flex items-center justify-between px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'submit'
                    ? 'bg-[#991b1b] text-white'
                    : 'text-stone-800 hover:bg-[#FAF7F2]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>{myWishlistLabel}</span>
                </span>
                {currentParticipant && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      activeTab === 'submit'
                        ? 'bg-rose-950/60 text-rose-100'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {currentParticipant.name.split(' ')[0]}
                  </span>
                )}
              </button>

              <Link
                href="/rules"
                onClick={closeMenus}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-stone-800 hover:bg-[#FAF7F2] transition-colors"
              >
                <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Rulebook</span>
              </Link>

              <Link
                href="/updates"
                onClick={closeMenus}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-stone-800 hover:bg-[#FAF7F2] transition-colors"
              >
                <History className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                <span>Updates &amp; Change History</span>
              </Link>

              <button
                type="button"
                onClick={handleSelectOrganizer}
                className={`w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'organizer'
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-800 hover:bg-[#FAF7F2]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Organizer Dashboard</span>
              </button>

              {currentParticipant && (
                <div className="pt-2 mt-2 border-t border-[#e5ded3] flex items-center justify-between gap-2 px-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-stone-900 block truncate">
                      Signed in as {currentParticipant.name}
                    </span>
                    <span className="text-[11px] text-stone-500 block truncate">
                      {currentParticipant.groupName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSwitchParticipant}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Switch</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>
    </>
  );
};
