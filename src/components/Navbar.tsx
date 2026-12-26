'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Gift,
  Home,
  ShieldCheck,
  Sparkles,
  LogOut,
  BookOpen,
  History,
  Info,
  Award,
  ClipboardList,
  ArrowUpRight,
  FileEdit,
  Menu,
  X,
} from 'lucide-react';
import { Participant } from '../types';
import { SUBMISSION_DEADLINE_MONTH_DAY } from '../lib/constants/deadline';
import { POST_CHRISTMAS_EVALUATION_URL } from '../lib/constants/links';

export type MainViewTab = 'home' | 'catalog' | 'submit' | 'organizer';

interface NavbarProps {
  activeTab: MainViewTab;
  setActiveTab: (tab: MainViewTab) => void;
  currentParticipant: Participant | null;
  onLogout: () => void;
  onOpenSubmitCard?: () => void;
  approvedCount: number;
  editingClosed?: boolean;
  archiveMode?: boolean;
  christmasEventMode?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentParticipant,
  onLogout,
  onOpenSubmitCard,
  approvedCount,
  editingClosed = false,
  archiveMode = false,
  christmasEventMode = false,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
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

  // Close mobile drawer on Escape key or clicking outside
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (mobileHeaderRef.current && !mobileHeaderRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  // Close mobile drawer cleanly if viewport widens to tablet/desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const closeMenu = () => setMobileMenuOpen(false);

  const isCatalogPrimary = archiveMode || christmasEventMode;
  const defaultPrimaryTab: MainViewTab = isCatalogPrimary ? 'catalog' : 'home';

  const handleSelectHome = () => {
    closeMenu();
    setActiveTab(defaultPrimaryTab);
  };

  const handleSelectCatalog = () => {
    closeMenu();
    setActiveTab('catalog');
  };

  const handleSelectSubmit = () => {
    closeMenu();
    if (onOpenSubmitCard) {
      onOpenSubmitCard();
    } else {
      setActiveTab('submit');
    }
  };

  const handleSelectOrganizer = () => {
    closeMenu();
    setActiveTab('organizer');
  };

  const handleSwitchParticipant = () => {
    closeMenu();
    onLogout();
  };

  return (
    <>
      {/* Top Festive Announcement Bar — scrolls away naturally so sticky nav stays compact */}
      <div className="bg-[#0f4c3a] text-amber-200 text-[11px] sm:text-xs py-1.5 px-3 sm:px-6 font-medium tracking-wide flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto md:mx-0 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            <strong>Monito Monita 2026</strong> •{' '}
            {archiveMode ? (
              <>
                <strong>Public Christmas Archive</strong> • Cap: <strong>₱500</strong>
              </>
            ) : (
              <>
                Cap: <strong>₱500</strong> •{' '}
                <span className="hidden sm:inline">
                  Deadline: <strong>{SUBMISSION_DEADLINE_MONTH_DAY}</strong> •{' '}
                </span>
                Revelation: <strong>Dec 25</strong>
              </>
            )}
          </span>
        </div>
        <div className="hidden md:flex items-center gap-3 text-emerald-100 text-xs shrink-0">
          <span>{archiveMode ? 'Read-Only 2026 Record' : 'Physical Draw Preserved'}</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">Organized Family Edition</span>
        </div>
      </div>

      {/* Unified Sticky Top Navigation Bar (Clean & Minimal across Desktop, Tablet, Mobile) */}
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
            {/* Left: Brand Identity — Always returns to the Homepage */}
            <button
              type="button"
              onClick={handleSelectHome}
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group shrink-0 text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] rounded-xl py-1 pr-1"
              aria-label="Monito Monita 2026 — Go to Homepage"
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
                <p className="text-[11px] text-stone-500 font-medium whitespace-nowrap hidden sm:block mt-0.5">
                  Pamilya Christmas Gift Exchange
                </p>
              </div>
            </button>

            {/* ===================================================================== */}
            {/* DESKTOP & TABLET NAVIGATION (md: >= 768px)                            */}
            {/* Simplified to essential links so Homepage remains the obvious hub     */}
            {/* ===================================================================== */}
            <div className="hidden md:flex items-center gap-2 lg:gap-3 shrink-0">
              <nav aria-label="Primary Navigation" className="flex items-center gap-1 lg:gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectHome}
                  aria-current={activeTab === defaultPrimaryTab ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 min-h-[40px] rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === defaultPrimaryTab
                      ? 'bg-[#0f4c3a] text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  {isCatalogPrimary ? (
                    <>
                      <Gift className="w-4 h-4 shrink-0" />
                      <span>Wishlists</span>
                    </>
                  ) : (
                    <>
                      <Home className="w-4 h-4 shrink-0" />
                      <span>Home</span>
                    </>
                  )}
                </button>

                <Link
                  href="/christmas-exhibit"
                  className="inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 min-h-[40px] rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors text-[#0f4c3a] bg-emerald-50/80 hover:bg-emerald-100/90 border border-emerald-200/80"
                >
                  <Award className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                  <span>2026 Exhibit</span>
                </Link>

                <Link
                  href="/about"
                  className="inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 min-h-[40px] rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors text-stone-700 hover:text-stone-950 hover:bg-stone-100"
                >
                  <Info className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                  <span>About</span>
                </Link>

                <Link
                  href="/rules"
                  className="inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 min-h-[40px] rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors text-stone-700 hover:text-stone-950 hover:bg-stone-100"
                >
                  <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Rulebook</span>
                </Link>

                <button
                  type="button"
                  onClick={handleSelectOrganizer}
                  aria-current={activeTab === 'organizer' ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 min-h-[40px] rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'organizer'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Organizer</span>
                </button>
              </nav>

              {/* Signed-In Participant Indicator (hidden in read-only archive mode) */}
              {!archiveMode && currentParticipant && (
                <div className="flex items-center gap-2 pl-2.5 border-l border-stone-200 text-xs shrink-0">
                  <div className="text-right leading-tight">
                    <span className="font-semibold text-stone-800 block max-w-[110px] truncate">
                      {currentParticipant.name}
                    </span>
                    <span className="text-stone-500 text-[11px] hidden lg:block max-w-[130px] truncate">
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
            {/* MOBILE NAVIGATION CONTROLS (< 768px)                                  */}
            {/* ===================================================================== */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {activeTab !== defaultPrimaryTab && (
                <button
                  type="button"
                  onClick={handleSelectHome}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#0f4c3a] text-white text-xs font-bold whitespace-nowrap shadow-2xs cursor-pointer"
                >
                  {isCatalogPrimary ? (
                    <>
                      <Gift className="w-3.5 h-3.5 shrink-0" />
                      <span>Wishlists</span>
                    </>
                  ) : (
                    <>
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      <span>Home</span>
                    </>
                  )}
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
              {!isCatalogPrimary && (
                <button
                  type="button"
                  onClick={handleSelectHome}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'home'
                      ? 'bg-[#0f4c3a] text-white'
                      : 'text-stone-800 hover:bg-[#FAF7F2]'
                  }`}
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Home</span>
                </button>
              )}

              {!editingClosed && (
                <button
                  type="button"
                  onClick={handleSelectSubmit}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'submit'
                      ? 'bg-[#991b1b] text-white'
                      : 'text-stone-800 hover:bg-[#FAF7F2]'
                  }`}
                >
                  <FileEdit className="w-4 h-4 shrink-0" />
                  <span>Submit / Edit Wishlist</span>
                </button>
              )}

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
                  <span>View Wishlists</span>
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

              <Link
                href="/christmas-exhibit"
                onClick={closeMenu}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-[#0f4c3a] bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/80 transition-colors"
              >
                <Award className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                <span>Christmas 2026 Exhibit</span>
              </Link>

              <div className="my-1 border-t border-stone-100" />

              <a
                href={POST_CHRISTMAS_EVALUATION_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeMenu}
                className="w-full flex items-center justify-between gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-stone-800 hover:bg-[#FAF7F2] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ClipboardList className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Post-Christmas Evaluation</span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 shrink-0" />
              </a>

              <Link
                href="/about"
                onClick={closeMenu}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-stone-800 hover:bg-[#FAF7F2] transition-colors"
              >
                <Info className="w-4 h-4 text-[#0f4c3a] shrink-0" />
                <span>About the Project</span>
              </Link>

              <Link
                href="/rules"
                onClick={closeMenu}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-stone-800 hover:bg-[#FAF7F2] transition-colors"
              >
                <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Rulebook</span>
              </Link>

              <Link
                href="/updates"
                onClick={closeMenu}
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
                    : 'text-stone-700 hover:bg-[#FAF7F2]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Organizer Dashboard</span>
              </button>

              {currentParticipant && (
                <div className="pt-2 mt-2 border-t border-[#e5ded3] flex items-center justify-between gap-2 px-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-stone-900 block truncate">
                      Selected: {currentParticipant.name}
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
