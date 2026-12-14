'use client';

import React, { useState, useMemo, useEffect } from 'react';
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

interface FamilyCatalogProps {
  participants: Participant[];
  groups: FamilyGroup[];
  currentParticipant?: Participant | null;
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
  onSwitchParticipant,
  onOpenSubmitWishlist,
  submissionSuccessNotification,
  onDismissNotification,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'submitted' | 'unsubmitted'>('all');
  const [viewMode, setViewMode] = useCatalogViewMode();
  const [activeModalData, setActiveModalData] = useState<{
    participant: Participant;
    item: WishlistItem;
  } | null>(null);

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

  // Filter participants by group, submission status, and search query
  const filteredParticipants = useMemo(() => {
    return participants.filter((p) => {
      // Group filter
      const matchesGroup = selectedGroup === 'all' || p.groupId === selectedGroup;

      // Status filter
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'submitted' && !!p.activeWishlist) ||
        (statusFilter === 'unsubmitted' && !p.activeWishlist);

      // Search query (matches participant name, family group, gift name, specs)
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.groupName.toLowerCase().includes(q) ||
        (p.activeWishlist && p.activeWishlist.giftName.toLowerCase().includes(q)) ||
        (p.activeWishlist?.specifications &&
          p.activeWishlist.specifications.toLowerCase().includes(q));

      return matchesGroup && matchesStatus && matchesSearch;
    });
  }, [participants, selectedGroup, statusFilter, searchQuery]);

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

        {/* Feature 5: Prominently Defined Deadline Countdown */}
        <div className="relative z-10 pt-2 border-t border-emerald-800/60">
          <DeadlineCountdown variant="banner" />
        </div>

        {/* Decorative background glow */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Search, Status & Group Filters Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-[#e8e2d8] space-y-4">
        {/* Top Row: Search and Action Button */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          {/* Search Input */}
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by participant name, group, or gift..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] focus:border-transparent text-sm bg-stone-50/50 text-stone-900"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Neutral Spruce Action Button (Contrast fix for Feature 4) */}
          <button
            onClick={() => {
              if (currentParticipant) {
                handleTriggerConfirmation(currentParticipant);
              } else {
                onOpenSubmitWishlist();
              }
            }}
            className="w-full sm:w-auto px-4 py-2.5 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <Gift className="w-4 h-4 text-amber-300" />
            <span>
              {currentParticipant
                ? currentParticipant.activeWishlist
                  ? `Edit My Wish (${currentParticipant.name})`
                  : `Submit Wish for ${currentParticipant.name}`
                : 'Submit or Edit My Wishlist'}
            </span>
          </button>
        </div>

        {/* Middle Row: Submission Status Filters & View Mode Selector */}
        <div className="border-t border-stone-100 pt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider mr-1">
              Status:
            </span>
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Members ({totalParticipants})
            </button>
            <button
              onClick={() => setStatusFilter('submitted')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === 'submitted'
                  ? 'bg-[#0f4c3a] text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Submitted ({submittedCount})</span>
            </button>
            <button
              onClick={() => setStatusFilter('unsubmitted')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === 'unsubmitted'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Waiting ({unsubmittedCount})</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider">
              View:
            </span>
            <CatalogViewSelector viewMode={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {/* Bottom Row: Family Group Filter Pills */}
        <div className="border-t border-stone-100 pt-3">
          <div className="flex items-center gap-2 mb-2 text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5 shrink-0" />
            <span>Filter by Family Group ({groups.length} Groups):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setSelectedGroup('all')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedGroup === 'all'
                  ? 'bg-[#0f4c3a] text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Groups ({participants.length})
            </button>
            {groups.map((group) => {
              const inGroup = participants.filter((p) => p.groupId === group.id);
              const submittedInGroup = inGroup.filter((p) => !!p.activeWishlist).length;
              return (
                <button
                  key={group.id}
                  onClick={() => setSelectedGroup(group.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    selectedGroup === group.id
                      ? 'bg-[#0f4c3a] text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {group.name} ({submittedInGroup}/{inGroup.length})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Multi-View Participant Catalog (Grid / List / Table sharing identical filtered data) */}
      {filteredParticipants.length > 0 ? (
        viewMode === 'list' ? (
          <CatalogListView
            participants={filteredParticipants}
            deadlineStatus={deadlineStatus}
            onSelectWishlist={(participant, item) => setActiveModalData({ participant, item })}
            onEditOrSubmit={handleTriggerConfirmation}
          />
        ) : viewMode === 'table' ? (
          <CatalogTableView
            participants={filteredParticipants}
            deadlineStatus={deadlineStatus}
            onSelectWishlist={(participant, item) => setActiveModalData({ participant, item })}
            onEditOrSubmit={handleTriggerConfirmation}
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
                  onEditWishlist={(target) => handleTriggerConfirmation(target)}
                />
              );
            }

            // Case B: Participant has NOT submitted a wishlist yet -> Display clear unsubmitted status card with dynamic urgency (Feature 4)
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-dashed border-stone-300 hover:border-amber-400 p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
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

                {/* Direct Action for this participant (Features 1 & 2: opens confirmation modal) */}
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
              </div>
            );
          })}
        </div>
        )
      ) : (
        /* Empty State */
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-stone-300 space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-stone-800">
              No Participants Found
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              No participants matched your current search query or group filter. Try adjusting or clearing your filters.
            </p>
          </div>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedGroup('all');
              setStatusFilter('all');
            }}
            className="px-4 py-2 bg-stone-800 text-white rounded-lg text-xs font-semibold hover:bg-stone-900 transition-colors cursor-pointer"
          >
            Reset Filters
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
          onEditWishlist={(participant) => {
            setActiveModalData(null);
            handleTriggerConfirmation(participant);
          }}
        />
      )}

      {/* Confirmation Dialog (Features 1, 2, & 6) */}
      {confirmingParticipant && (
        <EditConfirmationModal
          isOpen={!!confirmingParticipant}
          participant={confirmingParticipant}
          onClose={() => setConfirmingParticipant(null)}
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
};
