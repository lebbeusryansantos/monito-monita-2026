'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Search,
  Filter,
  Sparkles,
  Gift,
  Users,
  AlertCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  X,
  Check,
  ArrowUpDown,
  RotateCcw,
  FileDown,
  Printer,
  Loader2,
  Award,
  ArrowRight,
} from 'lucide-react';
import { Participant, FamilyGroup, WishlistItem } from '../types';
import { GiftCard } from './GiftCard';
import { GiftDetailModal } from './GiftDetailModal';
import { EditConfirmationModal } from './EditConfirmationModal';
import { DeadlineCountdown } from './DeadlineCountdown';
import { BackToTopButton } from './BackToTopButton';
import { CatalogViewSelector, useCatalogViewMode } from './CatalogViewSelector';
import { CatalogListView } from './CatalogListView';
import { CatalogTableView } from './CatalogTableView';
import { getDeadlineRemaining, DeadlineRemaining } from '../lib/constants/deadline';
import {
  ARCHIVE_MODE_MESSAGE,
  ARCHIVE_MODE_TITLE,
  CHRISTMAS_EVENT_MODE_MESSAGE,
  CHRISTMAS_EVENT_MODE_TITLE,
  CHRISTMAS_EVENT_REOPEN_LABEL,
  WISHLIST_EDITING_CLOSED_MESSAGE,
  WISHLIST_EDITING_CLOSED_TITLE,
  WISHLIST_EDITING_CLOSING_SOON_NOTICE,
} from '../lib/constants/editing';
import {
  CATALOG_SORT_OPTIONS,
  CatalogActiveFilterChip,
  CatalogSortOption,
  CatalogStatusFilter,
  filterAndSortCatalogParticipants,
  getActiveCatalogFilterChips,
  hasActiveCatalogControls,
} from '../lib/catalog/catalogFilter';

interface FamilyCatalogProps {
  participants: Participant[];
  groups: FamilyGroup[];
  currentParticipant?: Participant | null;
  editingClosed?: boolean;
  archiveMode?: boolean;
  christmasEventMode?: boolean;
  onSwitchParticipant?: () => void;
  onOpenSubmitWishlist: (participant?: Participant, acknowledgment?: 'self' | 'behalf') => void;
  submissionSuccessNotification?: {
    participantName: string;
    giftName: string;
    isOverwrite: boolean;
  } | null;
  onDismissNotification?: () => void;
}

export const FamilyCatalog: React.FC<FamilyCatalogProps> = ({
  participants,
  groups,
  currentParticipant,
  editingClosed = false,
  archiveMode = false,
  christmasEventMode = false,
  onSwitchParticipant,
  onOpenSubmitWishlist,
  submissionSuccessNotification,
  onDismissNotification,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<CatalogStatusFilter>('all');
  const [sortBy, setSortBy] = useState<CatalogSortOption>('default');
  const [viewMode, setViewMode] = useCatalogViewMode();
  const [activeModalData, setActiveModalData] = useState<{
    participant: Participant;
    item: WishlistItem;
  } | null>(null);
  const [downloadingPdfFormat, setDownloadingPdfFormat] = useState<'standard' | 'printable' | null>(
    null
  );
  const [pdfDownloadError, setPdfDownloadError] = useState<string | null>(null);

  // Edit / Submit confirmation dialog state (Features 1 & 2)
  const [confirmingParticipant, setConfirmingParticipant] = useState<Participant | null>(null);

  // Dynamic deadline & urgency tracking for unsubmitted progression (Feature 4 & 5)
  const [deadlineStatus, setDeadlineStatus] = useState<DeadlineRemaining>(() => getDeadlineRemaining());

  useEffect(() => {
    const interval = setInterval(() => {
      setDeadlineStatus(getDeadlineRemaining());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Stats across the official 31-member roster
  const totalParticipants = participants.length;
  const submittedCount = useMemo(
    () => participants.filter((p) => !!p.activeWishlist).length,
    [participants]
  );
  const unsubmittedCount = totalParticipants - submittedCount;
  const itemsWithExcess = useMemo(
    () => participants.filter((p) => p.activeWishlist && p.activeWishlist.excess > 0).length,
    [participants]
  );

  // Trigger confirmation dialog for either submission or edit (Features 1, 2, & 6)
  const handleTriggerConfirmation = (participant: Participant) => {
    setConfirmingParticipant(participant);
  };

  const handleConfirmAction = (participant: Participant, acknowledgmentType: 'self' | 'behalf') => {
    setConfirmingParticipant(null);
    onOpenSubmitWishlist(participant, acknowledgmentType);
  };

  // Download fresh public Complete Wishlist PDF (standard or one-page B&W printable)
  const handleDownloadPublicPdf = async (format: 'standard' | 'printable') => {
    if (downloadingPdfFormat !== null) return;
    setDownloadingPdfFormat(format);
    setPdfDownloadError(null);

    const endpoint =
      format === 'printable' ? '/api/catalog/pdf/printable' : '/api/catalog/pdf';
    let filename =
      format === 'printable'
        ? 'Monito_Monita_2026_One_Page_Printable_Wishlist.pdf'
        : 'Monito_Monita_2026_Complete_Wishlist.pdf';

    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
      });

      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(
          errPayload?.message ||
            'Could not generate the wishlist PDF right now. Please try again in a moment.'
        );
      }

      const disposition = res.headers.get('Content-Disposition');
      if (disposition) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not generate the wishlist PDF right now. Please try again.';
      setPdfDownloadError(msg);
    } finally {
      setDownloadingPdfFormat(null);
    }
  };

  // Filter & sort participants by group, submission status, search query, and selected sort order
  const filterState = useMemo(
    () => ({
      searchQuery,
      selectedGroup,
      statusFilter,
      sortBy,
    }),
    [searchQuery, selectedGroup, statusFilter, sortBy]
  );

  const filteredParticipants = useMemo(
    () => filterAndSortCatalogParticipants(participants, filterState),
    [participants, filterState]
  );

  const hasActiveControls = useMemo(
    () => hasActiveCatalogControls(filterState),
    [filterState]
  );

  const activeFilterChips = useMemo(
    () => getActiveCatalogFilterChips(filterState, groups),
    [filterState, groups]
  );

  const isFiltered =
    searchQuery.trim().length > 0 || selectedGroup !== 'all' || statusFilter !== 'all';

  const handleClearAllFilters = () => {
    setSearchQuery('');
    setSelectedGroup('all');
    setStatusFilter('all');
    setSortBy('default');
  };

  const handleRemoveFilterChip = (key: CatalogActiveFilterChip['key']) => {
    switch (key) {
      case 'searchQuery':
        setSearchQuery('');
        break;
      case 'selectedGroup':
        setSelectedGroup('all');
        break;
      case 'statusFilter':
        setStatusFilter('all');
        break;
      case 'sortBy':
        setSortBy('default');
        break;
    }
  };

  // Unsubmitted badge styling helper with progressive urgency (Feature 4)
  const renderUnsubmittedBadge = () => {
    if (deadlineStatus.isPassed) {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-100 text-rose-950 border border-rose-400 w-full justify-center shadow-2xs">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
          <span>Overdue (Late submissions accepted)</span>
        </div>
      );
    }

    if (deadlineStatus.urgency === 'very_close') {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 text-rose-950 border border-rose-300 w-full justify-center">
          <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
          <span>Urgent: Due Soon (Wishlist Needed)</span>
        </div>
      );
    }

    if (deadlineStatus.urgency === 'approaching') {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-950 border border-amber-300 w-full justify-center">
          <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>Deadline Approaching — Awaiting Wishlist</span>
        </div>
      );
    }

    // Normal / Far from deadline (> 7 days) -> Yellow
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-yellow-50 text-yellow-950 border border-yellow-300 w-full justify-center">
        <Clock className="w-3.5 h-3.5 text-yellow-700 shrink-0" />
        <span>Awaiting Wishlist (Not yet submitted)</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Submission Success Banner (Feature 1: Automatic Logout feedback) */}
      {submissionSuccessNotification && (
        <div
          role="alert"
          className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-md flex items-start justify-between gap-3 animate-in fade-in slide-in-from-top-2"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-extrabold text-emerald-950">
                {submissionSuccessNotification.isOverwrite
                  ? `${submissionSuccessNotification.participantName}'s Wishlist Updated! 🎄`
                  : `${submissionSuccessNotification.participantName}'s Wishlist Saved! 🎄`}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-900 leading-relaxed">
                Gift request for <strong>{submissionSuccessNotification.giftName}</strong> was successfully confirmed and saved to the family catalog.
              </p>
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-300">
                <span>✓ Automatically signed out for your privacy & session security.</span>
              </div>
            </div>
          </div>
          {onDismissNotification && (
            <button
              onClick={onDismissNotification}
              className="text-emerald-700 hover:text-emerald-950 p-1.5 rounded-xl hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
              aria-label="Dismiss success notification"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      )}

      {/* Active Selected Participant Card (Preserved Identity Section) */}
      {currentParticipant && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e5ded3] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0f4c3a] to-[#145a46] text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
              {currentParticipant.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-stone-900">
                  {currentParticipant.name}
                </span>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.2 rounded-full border border-amber-300">
                  {currentParticipant.groupName}
                </span>
              </div>
              <p className="text-xs text-stone-500">
                {currentParticipant.activeWishlist
                  ? 'Wishlist is active. You can edit your gift requests anytime.'
                  : 'No wishlist submitted yet. Share what you want for Christmas!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {!editingClosed && (
              <button
                type="button"
                onClick={() => handleTriggerConfirmation(currentParticipant)}
                className="px-4 py-2 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {currentParticipant.activeWishlist
                    ? `Edit My Wish (${currentParticipant.name})`
                    : `Submit Wish for ${currentParticipant.name}`}
                </span>
              </button>
            )}
            {onSwitchParticipant && (
              <button
                type="button"
                onClick={onSwitchParticipant}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl border border-stone-200 transition-colors cursor-pointer"
              >
                Switch Participant
              </button>
            )}
          </div>
        </div>
      )}

      {/* Festive Hero Greeting with Deadline Countdown */}
      <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0f4c3a] via-[#145a46] to-[#0a3528] text-white p-5 sm:p-8 shadow-xl border border-emerald-900/40 space-y-5">
        <div className="relative z-10 max-w-3xl space-y-2.5 sm:space-y-3">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-amber-400/20 text-amber-200 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full border border-amber-400/30">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Maligayang Pasko! Official 2026 Gift Gallery</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight font-sans">
            Family Wishlist Catalog
          </h1>
          <p className="text-emerald-100/90 text-xs sm:text-base leading-relaxed">
            Browse gift requests across all {groups.length} family groups. Each gift has a subsidized budget of <strong>₱500.00</strong>. Any excess is shouldered by the recipient on Revelation Day!
          </p>
          <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-2 sm:gap-4 text-[11px] sm:text-xs font-medium text-emerald-200">
            <span className="flex items-center gap-1.5 bg-emerald-950/60 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
              <strong>{submittedCount} of {totalParticipants}</strong> Wishlists Submitted
            </span>
            <span className="flex items-center gap-1.5 bg-emerald-950/60 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-800">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <strong>{unsubmittedCount}</strong> Awaiting Wishlist
            </span>
            {itemsWithExcess > 0 && (
              <span className="flex items-center gap-1.5 bg-emerald-950/60 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-800">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                <strong>{itemsWithExcess}</strong> Items with excess
              </span>
            )}
          </div>
        </div>

        {/* Feature 5: Prominently Defined Deadline Countdown (hidden while editing is closed; returns Dec 26) */}
        {!editingClosed && (
          <div className="relative z-10 pt-2 border-t border-emerald-800/60">
            <DeadlineCountdown variant="banner" />
          </div>
        )}

        {/* Decorative background glow */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Persistent Archive / Warning & Public PDF Download Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch">
        {/* Archive Notice (when 2026 event concluded) or Wishlist Changes Warning */}
        {archiveMode ? (
          <div
            role="note"
            data-testid="catalog-archive-banner"
            className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#FFFDF9] to-emerald-50/60 border border-emerald-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3 text-stone-800"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-300/80 text-[#0f4c3a] flex items-center justify-center shrink-0 mt-0.5">
                <Award className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <h2 className="text-sm font-extrabold text-stone-900 leading-snug">
                  {ARCHIVE_MODE_TITLE}
                </h2>
                <p className="text-xs sm:text-[13px] text-stone-700 leading-relaxed">
                  {ARCHIVE_MODE_MESSAGE}
                </p>
              </div>
            </div>
            <div>
              <Link
                href="/christmas-exhibit"
                data-testid="catalog-to-exhibit-link"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white font-bold text-xs transition-colors shadow-xs inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>View Christmas 2026 Exhibit</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              </Link>
            </div>
          </div>
        ) : (
          <div
            role="note"
            data-testid="catalog-wishlist-changes-warning"
            className="lg:col-span-5 rounded-2xl bg-amber-50/90 border border-amber-300/80 p-4 shadow-2xs flex items-start gap-3 text-amber-950"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-300/80 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="text-sm font-extrabold text-amber-950 leading-snug">
                {editingClosed
                  ? christmasEventMode
                    ? CHRISTMAS_EVENT_MODE_TITLE
                    : WISHLIST_EDITING_CLOSED_TITLE
                  : 'Important: Wishlist Changes'}
              </h2>
              {editingClosed ? (
                <p className="text-xs sm:text-[13px] text-amber-900 leading-relaxed">
                  {christmasEventMode ? CHRISTMAS_EVENT_MODE_MESSAGE : WISHLIST_EDITING_CLOSED_MESSAGE}
                </p>
              ) : (
                <>
                  <p className="text-xs sm:text-[13px] text-amber-900 leading-relaxed">
                    Wishlists may still be edited, but <strong className="font-bold text-amber-950">some gifts may have already been purchased</strong>. Please check before changing your wishlist — if you need to make changes, please inform the person responsible for your gift first.
                  </p>
                  <p className="text-[11px] font-semibold text-amber-800">
                    {WISHLIST_EDITING_CLOSING_SOON_NOTICE}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Public Wishlist PDF Download Options Card */}
        <div
          data-testid="public-pdf-download-card"
          className="lg:col-span-7 rounded-2xl bg-[#FFFDF9] border border-[#e5dac7] p-4 shadow-2xs flex flex-col justify-between gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Option 1: Existing Complete Wishlist (Standard PDF) */}
            <div className="rounded-xl bg-white border border-[#e8dfd0] p-3 flex flex-col justify-between gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPublicPdf('standard')}
                disabled={downloadingPdfFormat !== null}
                data-testid="download-public-pdf-btn"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-300 text-white font-bold text-xs transition-colors shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed select-none touch-manipulation [-webkit-tap-highlight-color:transparent]"
              >
                {downloadingPdfFormat === 'standard' ? (
                  <>
                    <Loader2 className="w-4 h-4 text-amber-300 animate-spin shrink-0" />
                    <span>Preparing Standard PDF...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Complete Wishlist (Standard PDF)</span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Full multi-page layout grouped by family for comfortable screen and phone viewing.
              </p>
            </div>

            {/* Option 2: New One-Page Printable Wishlist (PDF) */}
            <div className="rounded-xl bg-white border border-[#e8dfd0] p-3 flex flex-col justify-between gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPublicPdf('printable')}
                disabled={downloadingPdfFormat !== null}
                data-testid="download-printable-pdf-btn"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 text-white font-bold text-xs transition-colors shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed select-none touch-manipulation [-webkit-tap-highlight-color:transparent]"
              >
                {downloadingPdfFormat === 'printable' ? (
                  <>
                    <Loader2 className="w-4 h-4 text-stone-200 animate-spin shrink-0" />
                    <span>Preparing One-Page PDF...</span>
                  </>
                ) : (
                  <>
                    <Printer className="w-4 h-4 text-stone-200 shrink-0" />
                    <span>One-Page Printable Wishlist (PDF)</span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Compact black-and-white version, designed to fit on one Letter-sized page.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-stone-500 leading-relaxed">
            Both PDFs reflect the latest submitted wishlists. Please check with the gift recipient before purchasing, as wishlist information may change.
          </p>

          {pdfDownloadError && (
            <div
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950 flex items-center justify-between gap-2"
            >
              <span>{pdfDownloadError}</span>
              <button
                type="button"
                onClick={() => setPdfDownloadError(null)}
                aria-label="Dismiss PDF download error"
                className="text-amber-800 hover:text-amber-950 font-bold cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Compact Search, Sort, Status, View & Family Group Controls Bar */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 shadow-xs border border-[#e8e2d8] space-y-3">
        {/* Top Row: Always-Visible Search + Compact Sort + View Selector */}
        <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center lg:justify-between">
          {/* Single Prominent Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search wishlists by participant name, gift name, or family group"
              placeholder="Search participant, gift name, or family group..."
              className="w-full min-h-[42px] pl-10 pr-10 py-2 rounded-xl border border-stone-200 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] focus:border-transparent text-sm bg-stone-50/60 text-stone-900 placeholder:text-stone-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-200/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Compact Sort Control & View Selector */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="relative flex-1 sm:flex-none min-w-[180px] sm:w-[220px]">
              <label htmlFor="catalog-sort-select" className="sr-only">
                Sort wishlists
              </label>
              <ArrowUpDown
                className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="catalog-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
                className="w-full min-h-[42px] pl-8 pr-7 py-2 rounded-xl border border-stone-200 bg-[#FAF7F2] text-stone-800 text-xs sm:text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] focus:border-transparent cursor-pointer"
              >
                {CATALOG_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <CatalogViewSelector viewMode={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {/* Middle Row: Status Filters + Matching Result Count + Quick Submit CTA */}
        <div className="border-t border-stone-100 pt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none touch-manipulation ${
                statusFilter === 'all'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              All ({totalParticipants})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('submitted')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none touch-manipulation ${
                statusFilter === 'submitted'
                  ? 'bg-[#0f4c3a] text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Submitted ({submittedCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('unsubmitted')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none touch-manipulation ${
                statusFilter === 'unsubmitted'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Waiting ({unsubmittedCount})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              role="status"
              aria-live="polite"
              data-testid="catalog-result-count"
              className="inline-flex items-center px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-xs font-bold tabular-nums"
            >
              {isFiltered
                ? `${filteredParticipants.length} ${
                    filteredParticipants.length === 1 ? 'wishlist' : 'wishlists'
                  } found`
                : `${filteredParticipants.length} of ${totalParticipants} wishlists`}
            </span>

            {!editingClosed && (
              <button
                type="button"
                onClick={() => {
                  if (currentParticipant) {
                    handleTriggerConfirmation(currentParticipant);
                  } else {
                    onOpenSubmitWishlist();
                  }
                }}
                className="min-h-[36px] px-3.5 py-1.5 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold rounded-xl transition-colors shadow-2xs inline-flex items-center justify-center gap-1.5 cursor-pointer select-none touch-manipulation"
              >
                <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {currentParticipant
                    ? currentParticipant.activeWishlist
                      ? `Edit My Wish (${currentParticipant.name})`
                      : `Submit Wish for ${currentParticipant.name}`
                    : 'Submit / Edit My Wishlist'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom Row: 11 Family Group Chips (Horizontally scrollable on mobile, wraps cleanly on desktop) */}
        <div className="border-t border-stone-100 pt-2.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
              <Filter className="w-3.5 h-3.5 shrink-0 text-stone-400" />
              <span>Family Groups ({groups.length})</span>
            </div>
            <span className="md:hidden text-[10px] font-medium text-stone-400">
              Swipe for more →
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto md:flex-wrap no-scrollbar pb-0.5 md:pb-0">
            <button
              type="button"
              onClick={() => setSelectedGroup('all')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap select-none touch-manipulation ${
                selectedGroup === 'all'
                  ? 'bg-[#0f4c3a] text-white shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              All Groups ({participants.length})
            </button>
            {groups.map((group) => {
              const inGroup = participants.filter((p) => p.groupId === group.id);
              const submittedInGroup = inGroup.filter((p) => !!p.activeWishlist).length;
              return (
                <button
                  type="button"
                  key={group.id}
                  onClick={() => setSelectedGroup(group.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap select-none touch-manipulation ${
                    selectedGroup === group.id
                      ? 'bg-[#0f4c3a] text-white shadow-xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {group.name} ({submittedInGroup}/{inGroup.length})
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Filter Summary & Clear Filters Action */}
        {hasActiveControls && (
          <div className="border-t border-stone-100 pt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-stone-500 mr-0.5">Active:</span>
              {activeFilterChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFilterChip(chip.key)}
                    aria-label={`Remove ${chip.label}`}
                    className="p-0.5 rounded-full hover:bg-emerald-200/70 text-emerald-800 cursor-pointer transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={handleClearAllFilters}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 hover:text-stone-900 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Multi-View Participant Catalog (Grid / List / Table sharing identical filtered data) */}
      {filteredParticipants.length > 0 ? (
        viewMode === 'list' ? (
          <CatalogListView
            participants={filteredParticipants}
            deadlineStatus={deadlineStatus}
            onSelectWishlist={(participant, item) => setActiveModalData({ participant, item })}
            onEditOrSubmit={editingClosed ? undefined : handleTriggerConfirmation}
          />
        ) : viewMode === 'table' ? (
          <CatalogTableView
            participants={filteredParticipants}
            deadlineStatus={deadlineStatus}
            onSelectWishlist={(participant, item) => setActiveModalData({ participant, item })}
            onEditOrSubmit={editingClosed ? undefined : handleTriggerConfirmation}
          />
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredParticipants.map((p) => {
            // Case A: Participant has submitted a wishlist -> Display live GiftCard with immediate edit shortcut (Feature 2)
            if (p.activeWishlist) {
              return (
                <GiftCard
                  key={`${p.id}-${p.activeWishlist.id}`}
                  participant={p}
                  item={p.activeWishlist}
                  onClick={() => setActiveModalData({ participant: p, item: p.activeWishlist! })}
                  onEditWishlist={
                    editingClosed ? undefined : (target) => handleTriggerConfirmation(target)
                  }
                />
              );
            }

            // Case B: Participant has NOT submitted a wishlist yet -> Display clear unsubmitted status card with dynamic urgency (Feature 4)
            return (
              <div
                key={p.id}
                className="h-full bg-white rounded-2xl border border-dashed border-stone-300 hover:border-amber-400 p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Group Pill & Icon */}
                  <div className="flex items-center justify-between">
                    <span className="bg-stone-100 text-stone-700 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-stone-200">
                      {p.groupName}
                    </span>
                    <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
                      <Clock className="w-4 h-4" />
                    </div>
                  </div>

                  {/* Participant Name */}
                  <div>
                    <h3 className="font-extrabold text-stone-900 text-lg leading-tight">
                      {p.name}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Official Family Exchange Member
                    </p>
                  </div>

                  {/* Progressive Urgency Submission Status Badge (Feature 4) */}
                  {renderUnsubmittedBadge()}

                  <p className="text-xs text-stone-500 leading-relaxed">
                    {deadlineStatus.isPassed
                      ? 'The official deadline has passed, but late submissions are still accepted! Remind this member to submit.'
                      : 'This participant has not submitted their gift request yet. Check back soon or remind them to submit their wishlist!'}
                  </p>
                </div>

                {/* Direct Action for this participant (hidden while editing is closed) */}
                {editingClosed ? (
                  <div className="pt-3 border-t border-stone-100 text-center">
                    <p className="text-[11px] font-medium text-stone-500">
                      {archiveMode
                        ? 'Monito Monita 2026 is now a read-only archive.'
                        : christmasEventMode
                        ? `Submissions reopen ${CHRISTMAS_EVENT_REOPEN_LABEL}.`
                        : 'Wishlist submissions are currently closed.'}
                    </p>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-stone-100 flex flex-col gap-2">
                    <p className="text-xs font-medium text-stone-600 text-center leading-snug">
                      Are you <span className="font-semibold text-stone-800">{p.name}</span>?
                    </p>
                    <button
                      type="button"
                      onClick={() => handleTriggerConfirmation(p)}
                      aria-label={`Submit wishlist for ${p.name}`}
                      className="w-full min-h-[44px] py-2.5 px-4 bg-[#FAF7F2] hover:bg-amber-100/75 active:bg-amber-100 text-stone-900 hover:text-amber-950 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 border border-[#E7E0D5] hover:border-amber-300 cursor-pointer text-center shadow-2xs select-none [-webkit-user-select:none] [-webkit-touch-callout:none] touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] focus-visible:ring-offset-2"
                    >
                      <Gift
                        className="w-4 h-4 text-[#0f4c3a] shrink-0 pointer-events-none select-none"
                        aria-hidden="true"
                      />
                      <span className="pointer-events-none select-none leading-tight">Submit My Wishlist</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )
      ) : (
        /* Empty State */
        <div className="bg-white rounded-2xl p-10 sm:p-12 text-center border border-dashed border-stone-300 space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-stone-800">
              No Matching Wishlists Found
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 mt-1 leading-relaxed">
              No wishlists matched your current search or filter settings. Try a different search term or clear your filters to see all {totalParticipants} family members.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#0f4c3a] hover:bg-[#0a3528] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Clear Filters</span>
          </button>
        </div>
      )}

      {/* Back to Top Navigation */}
      <BackToTopButton variant="section" />

      {/* Gift Detail Modal */}
      {activeModalData && (
        <GiftDetailModal
          isOpen={!!activeModalData}
          onClose={() => setActiveModalData(null)}
          participant={activeModalData.participant}
          item={activeModalData.item}
          onEditWishlist={
            editingClosed
              ? undefined
              : (participant) => {
                  setActiveModalData(null);
                  handleTriggerConfirmation(participant);
                }
          }
        />
      )}

      {/* Confirmation Dialog (Unavoidable Edit Warning + Identity Confirmation) */}
      {confirmingParticipant && (
        <EditConfirmationModal
          isOpen={!!confirmingParticipant}
          participant={confirmingParticipant}
          editingClosed={editingClosed}
          christmasEventMode={christmasEventMode}
          onClose={() => setConfirmingParticipant(null)}
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
};
