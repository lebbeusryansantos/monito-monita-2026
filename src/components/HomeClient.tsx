'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  FileEdit,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Award,
  ClipboardList,
  History,
  Info,
  X,
  CheckCircle2,
  Gift,
  BookOpen,
} from 'lucide-react';
import { POST_CHRISTMAS_EVALUATION_URL } from '../lib/constants/links';
import {
  ParolStarIcon,
  PineCornerSprig,
  FestiveDivider,
  CardCornerOrnament,
} from './FestiveDecor';
import { Navbar, MainViewTab } from './Navbar';
import { FamilyCatalog } from './FamilyCatalog';
import { PinLogin } from './PinLogin';
import { WishlistForm } from './WishlistForm';
import { EditConfirmationModal } from './EditConfirmationModal';
import { OrganizerDashboard } from './OrganizerDashboard';
import { Footer } from './Footer';
import { Participant, WishlistItem, FamilyGroup } from '../types';
import type { CatalogDataSource } from '../lib/data/catalog';
import {
  findMostRecentLocalDraft,
  WishlistDraftRecord,
} from '../lib/drafts/wishlistDraft';
import { formatPhilippineTimestamp } from '../lib/constants/deadline';
import {
  DEFAULT_ACTIVITY_LIMIT,
  FAMILY_ACTIVITY_CHANNEL_NAME,
  FamilyActivityEvent,
  createSanitizedActivityEvent,
  deriveFamilyActivityFromParticipants,
  mergeFamilyActivityEvents,
} from '../lib/activity/familyActivity';
import { FamilyActivityFeed } from './FamilyActivityFeed';
import {
  ARCHIVE_MODE_MESSAGE,
  ARCHIVE_MODE_TITLE,
  CHRISTMAS_EVENT_MODE_MESSAGE,
  CHRISTMAS_EVENT_MODE_TITLE,
  WISHLIST_EDITING_CLOSED_MESSAGE,
  WISHLIST_EDITING_CLOSED_TITLE,
} from '../lib/constants/editing';

interface HomeClientProps {
  initialParticipants: Participant[];
  initialGroups: FamilyGroup[];
  initialActivityEvents?: FamilyActivityEvent[];
  editingClosed?: boolean;
  archiveMode?: boolean;
  christmasEventMode?: boolean;
  dataSource: CatalogDataSource;
  errorMessage?: string;
}

export const HomeClient: React.FC<HomeClientProps> = ({
  initialParticipants,
  initialGroups,
  initialActivityEvents,
  editingClosed = false,
  archiveMode = false,
  christmasEventMode = false,
  dataSource,
  errorMessage,
}) => {
  const isCatalogPrimary = archiveMode || christmasEventMode;

  // In permanent 2026 Archive Mode (or Christmas Event Mode), open directly on the public Family Wishlist Catalog.
  const [activeTab, setActiveTab] = useState<MainViewTab>(
    isCatalogPrimary ? 'catalog' : 'home'
  );
  const [participants, setParticipants] = useState<Participant[]>(initialParticipants);
  const [groups] = useState<FamilyGroup[]>(initialGroups);
  const [currentParticipant, setCurrentParticipant] = useState<Participant | null>(null);
  // Active editing session authorization (Features 1 & 2: cleared upon save while keeping participant visible)
  const [isAuthorizedToEdit, setIsAuthorizedToEdit] = useState<boolean>(false);
  // Confirmation dialog state across catalog and navbar entry points
  const [confirmingParticipant, setConfirmingParticipant] = useState<Participant | null>(null);

  // Feature 1: Clear submission success feedback displayed in catalog after automatic logout
  const [submissionSuccessNotification, setSubmissionSuccessNotification] = useState<{
    participantName: string;
    giftName: string;
    isOverwrite: boolean;
  } | null>(null);

  // Feature 3: Active editor acknowledgment tracked per participant
  const [activeAcknowledgment, setActiveAcknowledgment] = useState<Record<string, 'self' | 'behalf'>>({});

  // Draft Resume Prompt (disabled in read-only archive mode)
  const [resumableDraft, setResumableDraft] = useState<{
    participant: Participant;
    draft: WishlistDraftRecord;
  } | null>(null);
  const [dismissedResumePrompt, setDismissedResumePrompt] = useState<boolean>(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState<{
    participantName: string;
    syncedToServer: boolean;
  } | null>(null);

  // Compute counts & sanitized public recent activity (preserves every confirmed submission & repeated edit)
  const sharedCount = participants.filter((p) => !!p.activeWishlist).length;
  const [sessionActivityEvents, setSessionActivityEvents] = useState<FamilyActivityEvent[]>(() =>
    initialActivityEvents && initialActivityEvents.length > 0
      ? initialActivityEvents
      : deriveFamilyActivityFromParticipants(initialParticipants, DEFAULT_ACTIVITY_LIMIT)
  );
  const recentFamilyActivity = useMemo(
    () =>
      mergeFamilyActivityEvents(
        sessionActivityEvents,
        deriveFamilyActivityFromParticipants(participants, DEFAULT_ACTIVITY_LIMIT),
        DEFAULT_ACTIVITY_LIMIT
      ),
    [sessionActivityEvents, participants]
  );

  // Guard so URL navigation triggers (e.g. ?tab=submit from /rules) only run once on arrival
  const hasHandledInitialRouteRef = useRef<boolean>(false);

  // Restore selected participant from URL query param (?participant=) or sessionStorage on mount,
  // and handle navigation intents such as ?tab=submit (blocked in archive / closed mode).
  useEffect(() => {
    if (archiveMode) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const url = new URL(window.location.href);
        const tabParam = url.searchParams.get('tab');
        const rawParticipantParam = url.searchParams.get('participant');

        // Never treat the special 'choose' keyword as a participant ID
        const isSubmitIntent = tabParam === 'submit' || rawParticipantParam === 'choose';
        const explicitParticipantId =
          rawParticipantParam && rawParticipantParam !== 'choose' ? rawParticipantParam : null;

        const savedId = explicitParticipantId || sessionStorage.getItem('mm_selected_participant_id');
        const found = savedId ? participants.find((p) => p.id === savedId) : undefined;
        if (found) {
          setCurrentParticipant(found);
        }

        if (tabParam === 'catalog' && !hasHandledInitialRouteRef.current) {
          hasHandledInitialRouteRef.current = true;
          url.searchParams.delete('tab');
          window.history.replaceState({}, '', url.toString());
          setActiveTab('catalog');
        } else if (isSubmitIntent && !hasHandledInitialRouteRef.current) {
          hasHandledInitialRouteRef.current = true;
          // Clear transient trigger parameters so refreshes/tab switches do not re-trigger
          url.searchParams.delete('tab');
          if (rawParticipantParam === 'choose') {
            url.searchParams.delete('participant');
          }
          window.history.replaceState({}, '', url.toString());

          if (editingClosed) {
            setActiveTab(isCatalogPrimary ? 'catalog' : 'submit');
          } else {
            setActiveTab('submit');
            if (found) {
              // Preserve existing identity confirmation gate before opening edit/submit form
              setConfirmingParticipant(found);
            }
          }
        }
      } catch {
        // Safe fallback for SSR or restricted browser environments
      }
    });
    return () => {
      cancelled = true;
    };
  }, [participants, editingClosed, archiveMode, isCatalogPrimary]);

  // Always scroll to top when changing tabs and clear edit authorization whenever leaving the form
  // so every subsequent edit attempt must pass through the edit warning & identity gate again.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  const handleNavigateTab = (tab: MainViewTab) => {
    if (tab !== 'submit') {
      setIsAuthorizedToEdit(false);
    }
    if (isCatalogPrimary && tab === 'home') {
      setActiveTab('catalog');
      return;
    }
    if (editingClosed && tab === 'submit') {
      setActiveTab(isCatalogPrimary ? 'catalog' : 'submit');
      return;
    }
    setActiveTab(tab);
  };

  // Detect any unfinished local draft only when editing is open (disabled in read-only archive mode)
  useEffect(() => {
    if (editingClosed || archiveMode) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const found = findMostRecentLocalDraft(participants);
      setResumableDraft(found);
    });
    return () => {
      cancelled = true;
    };
  }, [participants, activeTab, editingClosed, archiveMode]);

  const handleSaveAndFinishLater = (participantName: string, syncedToServer: boolean) => {
    setDraftSavedNotice({ participantName, syncedToServer });
    setDismissedResumePrompt(false);
    setActiveTab(isCatalogPrimary ? 'catalog' : 'home');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Card 1 entry: always open the simple participant-selection dropdown screen (blocked when editingClosed)
  const handleOpenSubmitCard = () => {
    setIsAuthorizedToEdit(false);
    setSubmissionSuccessNotification(null);
    setActiveTab(editingClosed && isCatalogPrimary ? 'catalog' : 'submit');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Handle participant selection from screen ("Choose Your Name")
  const handleLoginSuccess = (p: Participant) => {
    // Find freshest participant instance from state
    const fresh = participants.find((item) => item.id === p.id) || p;
    setCurrentParticipant(fresh);
    // Open confirmation dialog before authorizing editing
    setConfirmingParticipant(fresh);
  };

  // Direct submission flow: bypasses "Choose Your Name" when clicking "Are you X? Submit here ->"
  // or when clicking "Are you X? Edit your wishlist here" (Features 1, 2, & 6)
  const handleOpenSubmitWishlist = (p?: Participant, acknowledgment?: 'self' | 'behalf') => {
    if (editingClosed) {
      setIsAuthorizedToEdit(false);
      setActiveTab(isCatalogPrimary ? 'catalog' : 'submit');
      return;
    }
    if (p) {
      const fresh = participants.find((item) => item.id === p.id) || p;
      if (acknowledgment) {
        setCurrentParticipant(fresh);
        setActiveAcknowledgment((prev) => ({ ...prev, [fresh.id]: acknowledgment }));
        setIsAuthorizedToEdit(true);
        try {
          sessionStorage.setItem('mm_selected_participant_id', fresh.id);
          const url = new URL(window.location.href);
          url.searchParams.set('participant', fresh.id);
          window.history.replaceState({}, '', url.toString());
        } catch {
          // Safe fallback
        }
        setActiveTab('submit');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        setConfirmingParticipant(fresh);
      }
    } else if (currentParticipant) {
      if (isAuthorizedToEdit) {
        setActiveTab('submit');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        setConfirmingParticipant(currentParticipant);
      }
    } else {
      setActiveTab('submit');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const handleConfirmParticipantDialog = (p: Participant, acknowledgmentType: 'self' | 'behalf') => {
    setConfirmingParticipant(null);
    handleOpenSubmitWishlist(p, acknowledgmentType);
  };

  const handleSwitchParticipant = () => {
    setCurrentParticipant(null);
    setIsAuthorizedToEdit(false);
    try {
      sessionStorage.removeItem('mm_selected_participant_id');
      const url = new URL(window.location.href);
      url.searchParams.delete('participant');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Safe fallback
    }
  };

  // Feature 1 & 2: Automatic Logout After Successful Submission
  // Validates and confirms save, logs out active editing session,
  // preserves participant identity card, displays clear success notification,
  // and returns participant cleanly to the public catalog.
  const handleSubmissionSuccess = (
    item: WishlistItem,
    isOverwrite: boolean,
    activityEvent?: FamilyActivityEvent
  ) => {
    // 1. Update in-memory roster with saved wishlist item
    handleSaveWishlist(item);

    // 2. Identify participant name for notification & sanitized public activity feed
    const matched = participants.find((p) => p.id === item.participantId);
    const participantName = matched?.name || currentParticipant?.name || 'Participant';

    const confirmedActivity =
      activityEvent ??
      createSanitizedActivityEvent({
        participantName,
        action: isOverwrite ? 'edited' : 'submitted',
        occurredAt: isOverwrite
          ? item.versionEditedAt || item.updatedAt || new Date().toISOString()
          : item.submittedAt,
      });

    if (confirmedActivity) {
      setSessionActivityEvents((prev) =>
        mergeFamilyActivityEvents([confirmedActivity], prev, DEFAULT_ACTIVITY_LIMIT)
      );
      // Broadcast immediately to other open tabs on the same browser
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        try {
          const ch = new BroadcastChannel(FAMILY_ACTIVITY_CHANNEL_NAME);
          ch.postMessage(confirmedActivity);
          ch.close();
        } catch {
          // Ignore BroadcastChannel restriction
        }
      }
    }

    // 3. Clear active editing authorization session & temporary acknowledgment (keep participant selection visible)
    setIsAuthorizedToEdit(false);
    setActiveAcknowledgment((prev) => {
      const copy = { ...prev };
      delete copy[item.participantId];
      return copy;
    });

    // 4. Clear any draft notice and set prominent success notification banner for the catalog
    setDraftSavedNotice(null);
    setResumableDraft(null);
    setSubmissionSuccessNotification({
      participantName,
      giftName: item.giftName,
      isOverwrite,
    });

    // 5. Return participant cleanly to the two-card homepage with confirmation banner
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Participant saves/updates wishlist (directly published to family catalog)
  // Step 2B: Read-only phase; memory state updated for immediate session feedback
  const handleSaveWishlist = (updatedItem: WishlistItem) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === updatedItem.participantId) {
          const updated = {
            ...p,
            activeWishlist: {
              ...updatedItem,
              status: 'approved' as const,
              previousApprovedVersion: undefined,
            },
          };
          if (currentParticipant?.id === p.id) {
            setCurrentParticipant(updated);
          }
          return updated;
        }
        return p;
      })
    );
  };

  // Organizer clears note on wishlist
  const handleApproveWishlist = (participantId: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId && p.activeWishlist) {
          const clearedItem: WishlistItem = {
            ...p.activeWishlist,
            status: 'approved',
            rejectionReason: undefined,
          };
          const updated = { ...p, activeWishlist: clearedItem };
          if (currentParticipant?.id === p.id) {
            setCurrentParticipant(updated);
          }
          return updated;
        }
        return p;
      })
    );
  };

  // Organizer attaches friendly note / requests revision
  const handleRejectWishlist = (participantId: string, reason: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId && p.activeWishlist) {
          const notedItem: WishlistItem = {
            ...p.activeWishlist,
            rejectionReason: reason,
          };
          const updated = { ...p, activeWishlist: notedItem };
          if (currentParticipant?.id === p.id) {
            setCurrentParticipant(updated);
          }
          return updated;
        }
        return p;
      })
    );
  };

  // Organizer toggles fulfillment status on Revelation Day
  const handleToggleFulfillment = (participantId: string, status: boolean) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId) {
          return {
            ...p,
            fulfillment: {
              grantedOnTheDay: status,
              pickedBy: p.fulfillment?.pickedBy || '',
              notes: p.fulfillment?.notes,
            },
          };
        }
        return p;
      })
    );
  };

  // Organizer updates "Picked By" donor name
  const handleUpdatePickedBy = (participantId: string, donorName: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId) {
          return {
            ...p,
            fulfillment: {
              grantedOnTheDay: p.fulfillment?.grantedOnTheDay ?? null,
              pickedBy: donorName,
              notes: p.fulfillment?.notes,
            },
          };
        }
        return p;
      })
    );
  };

  // Organizer permanently force-deletes a participant's wishlist
  const handleDeleteWishlist = (participantId: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId) {
          return {
            ...p,
            activeWishlist: undefined,
          };
        }
        return p;
      })
    );
    if (currentParticipant?.id === participantId) {
      setCurrentParticipant((prev) => (prev ? { ...prev, activeWishlist: undefined } : null));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      {/* Development Diagnostic Banner (Shown only in development if query failed) */}
      {process.env.NODE_ENV === 'development' && dataSource === 'mock_fallback' && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-900 text-xs py-1.5 px-4 text-center">
          ⚠️ <strong>Development Notice:</strong> Supabase live query failed (
          {errorMessage || 'connection error'}). Displaying local fallback roster.
        </div>
      )}

      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleNavigateTab}
        currentParticipant={archiveMode ? null : currentParticipant}
        onLogout={handleSwitchParticipant}
        onOpenSubmitCard={handleOpenSubmitCard}
        approvedCount={sharedCount}
        editingClosed={editingClosed}
        archiveMode={archiveMode}
        christmasEventMode={christmasEventMode}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-8">
        {/* Submission Success Banner (shown on the two-card homepage after saving/updating a wishlist) */}
        {activeTab === 'home' && submissionSuccessNotification && (
          <div
            role="status"
            className="max-w-4xl mx-auto mb-6 bg-emerald-50 border border-emerald-300 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-emerald-950 text-sm sm:text-base">
                  {submissionSuccessNotification.isOverwrite
                    ? `Wishlist updated for ${submissionSuccessNotification.participantName}!`
                    : `Wishlist submitted for ${submissionSuccessNotification.participantName}!`}
                </p>
                <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                  Saved gift request: <strong>{submissionSuccessNotification.giftName}</strong>. It is now live in the family catalog.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => {
                  setSubmissionSuccessNotification(null);
                  setActiveTab('catalog');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View Wishlists</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSubmissionSuccessNotification(null)}
                aria-label="Dismiss submission confirmation"
                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Draft Saved Reassurance Banner (shown right after clicking Save and Finish Later) */}
        {(activeTab === 'home' || activeTab === 'catalog') && draftSavedNotice && (
          <div
            role="status"
            className={`${
              activeTab === 'home' ? 'max-w-4xl mx-auto' : ''
            } mb-5 bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs sm:text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs`}
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-amber-950">
                  Draft saved for {draftSavedNotice.participantName}!
                </p>
                <p className="text-xs text-amber-900 mt-0.5">
                  {draftSavedNotice.syncedToServer
                    ? 'Your unfinished wishlist is saved privately and will not appear in the family catalog until you submit. You can come back anytime—even on another device—to finish.'
                    : 'Your unfinished wishlist is saved privately on this device and will not appear in the family catalog until you submit.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              {resumableDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSavedNotice(null);
                    handleOpenSubmitWishlist(resumableDraft.participant);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Resume Wishlist</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setDraftSavedNotice(null)}
                aria-label="Dismiss draft saved notice"
                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Welcome Back / Continue Unfinished Draft Prompt (hidden while editing is closed; drafts stay preserved) */}
        {!editingClosed &&
          resumableDraft &&
          !draftSavedNotice &&
          !dismissedResumePrompt &&
          (activeTab === 'home' ||
            activeTab === 'catalog' ||
            (activeTab === 'submit' && !isAuthorizedToEdit)) && (
            <div
              role="status"
              className={`${
                activeTab === 'home' ? 'max-w-4xl mx-auto' : ''
              } mb-5 bg-emerald-50 border border-emerald-300 rounded-2xl p-4 text-xs sm:text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs`}
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-[#0f4c3a] shrink-0 mt-0.5">
                  <FileEdit className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-extrabold text-emerald-950">
                    Welcome back, {resumableDraft.participant.name}! You have an unfinished wishlist.
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Continue where you left off (saved {formatPhilippineTimestamp(resumableDraft.draft.updatedAt)}). Drafts stay private until you submit.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => handleOpenSubmitWishlist(resumableDraft.participant)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  <span>Continue Draft</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedResumePrompt(true)}
                  aria-label="Dismiss continue draft banner"
                  className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        {/* ===================================================================== */}
        {/* WARM FILIPINO FAMILY CHRISTMAS THREE-CARD MAIN MENU HOMEPAGE          */}
        {/* ===================================================================== */}
        {activeTab === 'home' && (
          <section
            aria-label="Monito Monita 2026 Homepage"
            className="relative max-w-5xl mx-auto py-3 sm:py-8 space-y-6 sm:space-y-8"
          >
            {/* Warm Festive Invitation Frame for the Welcoming Header */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#FFFDF8] via-[#FDF9F0] to-[#FAF4E8] border border-[#e6dac6] px-5 py-7 sm:px-10 sm:py-9 shadow-xs">
              {/* Subtle candlelight warm top glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0f4c3a] via-[#d97706] to-[#991b1b]"
              />
              {/* Subtle pine & holly corner accents */}
              <PineCornerSprig className="pointer-events-none hidden sm:block absolute -top-1 -left-1 w-28 h-20" />
              <PineCornerSprig
                flip
                className="pointer-events-none hidden sm:block absolute -top-1 -right-1 w-28 h-20"
              />

              <div className="relative text-center space-y-3 sm:space-y-3.5 max-w-2xl mx-auto">
                <div className="inline-flex items-center gap-2 bg-[#f5efe2] text-[#0f4c3a] text-xs sm:text-sm font-semibold px-4 py-1.5 rounded-full border border-amber-300/70 shadow-2xs">
                  <ParolStarIcon className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Maligayang Pasko · Pamilya Gift Exchange</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-black tracking-tight text-stone-900 leading-tight">
                  Monito Monita 2026
                </h1>

                <FestiveDivider className="py-0.5" />

                <p className="text-sm sm:text-base text-stone-700 max-w-xl mx-auto leading-relaxed">
                  Welcome, family! Submit or update your gift wish, browse everyone&apos;s wishlists and printable PDFs, or revisit our Christmas 2026 Exhibit.
                </p>
              </div>
            </div>

            {/* MAIN MENU: Three Balanced Primary Destinations */}
            <div className="space-y-3" aria-labelledby="main-menu-heading">
              <div className="flex items-center justify-between px-1">
                <h2
                  id="main-menu-heading"
                  className="text-xs font-extrabold uppercase tracking-wider text-stone-500"
                >
                  Main Menu
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {/* Card 1: Submit / Edit Wishlist */}
                <button
                  type="button"
                  onClick={handleOpenSubmitCard}
                  data-testid="home-card-submit"
                  className="group relative overflow-hidden w-full text-left bg-[#FFFDF9] hover:bg-[#FFF9F5] active:bg-[#FDF2EE] rounded-2xl sm:rounded-3xl border-2 border-[#e6dac6] hover:border-[#991b1b]/80 shadow-sm hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between min-h-[224px] sm:min-h-[260px] select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#991b1b] focus-visible:ring-offset-2"
                >
                  {/* Warm Burgundy & Gold Festive Ribbon Bar */}
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full bg-gradient-to-r from-[#8b1e24] via-[#b91c1c] to-[#d97706]"
                  />

                  {/* Subtle Background Gift Illustration */}
                  <CardCornerOrnament
                    variant="gift"
                    className="pointer-events-none absolute -bottom-3 -right-3 w-28 h-28 text-[#991b1b]/[0.07] group-hover:text-[#991b1b]/[0.11] transition-colors"
                  />

                  <div className="relative p-6 flex-1 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-[#991b1b] to-[#74161a] text-white flex items-center justify-center shadow-sm ring-4 ring-amber-100/70 shrink-0">
                          <FileEdit className="w-6 h-6 text-amber-200" />
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50/90 text-[#8b1e24] border border-rose-200/80 text-[11px] font-semibold whitespace-nowrap">
                          <ParolStarIcon className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>For participants</span>
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xl font-extrabold tracking-tight text-stone-900 group-hover:text-[#8b1e24] transition-colors">
                          Submit / Edit Wishlist
                        </h3>
                        <p className="text-sm text-stone-600 leading-relaxed">
                          Add your 2026 gift wish, save drafts, or update your existing wishlist anytime by selecting your name.
                        </p>
                      </div>
                    </div>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#991b1b] group-hover:bg-[#7f1d1d] text-white text-sm font-bold shadow-xs transition-colors">
                        <span>Choose your name</span>
                        <ArrowRight className="w-4 h-4 text-amber-200 shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </button>

                {/* Card 2: View Wishlists */}
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  data-testid="home-card-catalog"
                  className="group relative overflow-hidden w-full text-left bg-[#FFFDF9] hover:bg-[#F5FBF8] active:bg-[#EBF6F0] rounded-2xl sm:rounded-3xl border-2 border-[#e6dac6] hover:border-[#0f4c3a]/80 shadow-sm hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between min-h-[224px] sm:min-h-[260px] select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] focus-visible:ring-offset-2"
                >
                  {/* Warm Evergreen & Gold Festive Ribbon Bar */}
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full bg-gradient-to-r from-[#0f4c3a] via-[#15634c] to-[#d97706]"
                  />

                  {/* Subtle Background Christmas Ornament Illustration */}
                  <CardCornerOrnament
                    variant="ornament"
                    className="pointer-events-none absolute -bottom-3 -right-3 w-28 h-28 text-[#0f4c3a]/[0.07] group-hover:text-[#0f4c3a]/[0.11] transition-colors"
                  />

                  <div className="relative p-6 flex-1 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-[#0f4c3a] to-[#0a3528] text-white flex items-center justify-center shadow-sm ring-4 ring-amber-100/70 shrink-0">
                          <Gift className="w-6 h-6 text-amber-200" />
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-[#0f4c3a] border border-emerald-200/90 text-[11px] font-bold whitespace-nowrap tabular-nums">
                          <span>{sharedCount} of {participants.length} submitted</span>
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xl font-extrabold tracking-tight text-stone-900 group-hover:text-[#0f4c3a] transition-colors">
                          View Wishlists
                        </h3>
                        <p className="text-sm text-stone-600 leading-relaxed">
                          Browse the family gift catalog, search and filter wishlists, and download standard or one-page PDFs.
                        </p>
                      </div>
                    </div>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f4c3a] group-hover:bg-[#092f24] text-white text-sm font-bold shadow-xs transition-colors">
                        <span>Open family catalog</span>
                        <ArrowRight className="w-4 h-4 text-amber-200 shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </button>

                {/* Card 3: Christmas 2026 Exhibit (NEW Primary Destination) */}
                <Link
                  href="/christmas-exhibit"
                  data-testid="home-card-exhibit"
                  className="md:col-span-2 lg:col-span-1 group relative overflow-hidden w-full text-left bg-[#FFFDF9] hover:bg-[#FFFBF2] active:bg-[#FAF2DE] rounded-2xl sm:rounded-3xl border-2 border-[#e6dac6] hover:border-amber-600/80 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between min-h-[224px] sm:min-h-[260px] select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2"
                >
                  {/* Warm Gold & Evergreen Festive Ribbon Bar */}
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full bg-gradient-to-r from-[#b45309] via-[#d97706] to-[#0f4c3a]"
                  />

                  {/* Subtle Background Ornament Illustration */}
                  <CardCornerOrnament
                    variant="ornament"
                    className="pointer-events-none absolute -bottom-3 -right-3 w-28 h-28 text-amber-700/[0.08] group-hover:text-amber-700/[0.13] transition-colors"
                  />

                  <div className="relative p-6 flex-1 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-[#b45309] to-[#92400e] text-white flex items-center justify-center shadow-sm ring-4 ring-amber-100/80 shrink-0">
                          <Award className="w-6 h-6 text-amber-100" />
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200/90 text-[11px] font-bold whitespace-nowrap">
                          <ParolStarIcon className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>2026 Results</span>
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xl font-extrabold tracking-tight text-stone-900 group-hover:text-amber-900 transition-colors">
                          Christmas 2026 Exhibit
                        </h3>
                        <p className="text-sm text-stone-600 leading-relaxed">
                          View who picked each gift, completed gift exchange results, and the one-page printable exhibit.
                        </p>
                      </div>
                    </div>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#b45309] group-hover:bg-[#92400e] text-white text-sm font-bold shadow-xs transition-colors">
                        <span>Open 2026 exhibit</span>
                        <ArrowRight className="w-4 h-4 text-amber-100 shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </div>
            </div>

            {/* ADDITIONAL RESOURCES */}
            <div className="space-y-3" aria-labelledby="additional-resources-heading">
              <div className="flex items-center justify-between px-1">
                <h2
                  id="additional-resources-heading"
                  className="text-xs font-extrabold uppercase tracking-wider text-stone-500"
                >
                  Additional Resources
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <a
                  href={POST_CHRISTMAS_EVALUATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="resource-post-christmas-evaluation"
                  className="group rounded-2xl bg-[#FFFDF9] hover:bg-amber-50/70 border border-[#e6dac6] hover:border-amber-300 p-4 shadow-2xs transition-colors flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 font-extrabold text-sm text-stone-900 group-hover:text-[#0f4c3a] transition-colors">
                      <span className="truncate">Post-Christmas Evaluation</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#0f4c3a] shrink-0" />
                    </div>
                    <p className="text-xs text-stone-600 mt-0.5 leading-snug">
                      Share your family feedback on this year&apos;s exchange.
                    </p>
                  </div>
                </a>

                <Link
                  href="/rules"
                  data-testid="resource-rules"
                  className="group rounded-2xl bg-[#FFFDF9] hover:bg-emerald-50/50 border border-[#e6dac6] hover:border-emerald-300 p-4 shadow-2xs transition-colors flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[#0f4c3a] flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-extrabold text-sm text-stone-900 group-hover:text-[#0f4c3a] transition-colors block">
                      Rules
                    </span>
                    <p className="text-xs text-stone-600 mt-0.5 leading-snug">
                      Official ₱500 budget guidelines and gift exchange rules.
                    </p>
                  </div>
                </Link>

                <Link
                  href="/updates"
                  data-testid="resource-updates"
                  className="group rounded-2xl bg-[#FFFDF9] hover:bg-emerald-50/50 border border-[#e6dac6] hover:border-emerald-300 p-4 shadow-2xs transition-colors flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[#0f4c3a] flex items-center justify-center shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-extrabold text-sm text-stone-900 group-hover:text-[#0f4c3a] transition-colors block">
                      Updates
                    </span>
                    <p className="text-xs text-stone-600 mt-0.5 leading-snug">
                      Website milestones and public change history.
                    </p>
                  </div>
                </Link>

                <Link
                  href="/about"
                  data-testid="resource-about"
                  className="group rounded-2xl bg-[#FFFDF9] hover:bg-emerald-50/50 border border-[#e6dac6] hover:border-emerald-300 p-4 shadow-2xs transition-colors flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 text-[#991b1b] flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-extrabold text-sm text-stone-900 group-hover:text-[#0f4c3a] transition-colors block">
                      About
                    </span>
                    <p className="text-xs text-stone-600 mt-0.5 leading-snug">
                      The story behind Monito Monita 2026.
                    </p>
                  </div>
                </Link>
              </div>
            </div>

            {/* Warm, Minimal Key Info Strip */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#e6dac6] px-4 py-3.5 shadow-2xs flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-stone-600">
              <span>
                <strong className="text-stone-800">₱500</strong> gift budget
              </span>
              <span className="text-amber-500/80" aria-hidden="true">✦</span>
              <span>
                Revelation Day: <strong className="text-stone-800">December 25, 2026</strong>
              </span>
              <span className="text-amber-500/80" aria-hidden="true">✦</span>
              <span>
                <strong className="text-stone-800">Physical Draw</strong> Preserved
              </span>
            </div>

            {/* Quiet, Live Family Activity Feed (latest 5 public submissions/edits only) */}
            <FamilyActivityFeed
              initialEvents={recentFamilyActivity}
              enableLivePolling={dataSource === 'supabase'}
            />
          </section>
        )}

        {activeTab === 'catalog' && (
          <div className="space-y-6">
            {!isCatalogPrimary && (
              <div>
                <button
                  type="button"
                  onClick={() => handleNavigateTab('home')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-[#e5ded3] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Back to Home</span>
                </button>
              </div>
            )}
            <FamilyCatalog
              participants={participants}
              groups={groups}
              currentParticipant={archiveMode ? null : currentParticipant}
              editingClosed={editingClosed}
              archiveMode={archiveMode}
              christmasEventMode={christmasEventMode}
              onSwitchParticipant={handleSwitchParticipant}
              onOpenSubmitWishlist={handleOpenSubmitWishlist}
              submissionSuccessNotification={submissionSuccessNotification}
              onDismissNotification={() => setSubmissionSuccessNotification(null)}
            />
            {archiveMode && (
              <div className="max-w-4xl mx-auto">
                <FamilyActivityFeed
                  initialEvents={recentFamilyActivity}
                  enableLivePolling={false}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'submit' && (
          <div>
            {editingClosed ? (
              <div className="max-w-lg mx-auto my-6 sm:my-10 bg-white rounded-2xl sm:rounded-3xl border border-amber-200 p-6 sm:p-8 shadow-sm text-center space-y-4">
                <h1 className="text-xl sm:text-2xl font-black text-stone-900">
                  {archiveMode
                    ? ARCHIVE_MODE_TITLE
                    : christmasEventMode
                    ? CHRISTMAS_EVENT_MODE_TITLE
                    : WISHLIST_EDITING_CLOSED_TITLE}
                </h1>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {archiveMode
                    ? ARCHIVE_MODE_MESSAGE
                    : christmasEventMode
                    ? CHRISTMAS_EVENT_MODE_MESSAGE
                    : WISHLIST_EDITING_CLOSED_MESSAGE}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleNavigateTab('catalog')}
                    className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    View Wishlists
                  </button>
                  {archiveMode && (
                    <Link
                      href="/christmas-exhibit"
                      className="min-h-[42px] px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#0f4c3a] text-sm font-bold transition-colors inline-flex items-center"
                    >
                      View Christmas 2026 Exhibit
                    </Link>
                  )}
                  {!isCatalogPrimary && (
                    <button
                      type="button"
                      onClick={() => handleNavigateTab('home')}
                      className="min-h-[42px] px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Back to Home
                    </button>
                  )}
                </div>
              </div>
            ) : isAuthorizedToEdit && currentParticipant ? (
              <WishlistForm
                key={currentParticipant.id}
                participant={currentParticipant}
                onSaveWishlist={handleSaveWishlist}
                onBackToCatalog={() => handleNavigateTab('catalog')}
                onLogout={handleSwitchParticipant}
                onSubmissionSuccess={handleSubmissionSuccess}
                onSaveAndFinishLater={handleSaveAndFinishLater}
                initialEditorAcknowledgment={activeAcknowledgment[currentParticipant.id]}
              />
            ) : (
              <PinLogin
                key={currentParticipant?.id || 'choose-participant'}
                participants={participants}
                groups={groups}
                initialParticipantId={currentParticipant?.id || ''}
                onLoginSuccess={handleLoginSuccess}
                onBackToHome={() => handleNavigateTab('home')}
              />
            )}
          </div>
        )}

        {activeTab === 'organizer' && (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => handleNavigateTab(isCatalogPrimary ? 'catalog' : 'home')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-[#e5ded3] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isCatalogPrimary ? 'Back to Wishlists' : 'Back to Home'}</span>
              </button>
            </div>
            <OrganizerDashboard
              participants={participants}
              onApproveWishlist={handleApproveWishlist}
              onRejectWishlist={handleRejectWishlist}
              onToggleFulfillment={handleToggleFulfillment}
              onUpdatePickedBy={handleUpdatePickedBy}
              onDeleteWishlist={handleDeleteWishlist}
            />
          </div>
        )}
      </main>

      {/* Unavoidable Edit Warning + Identity Confirmation Modal across all entry points */}
      {confirmingParticipant && (
        <EditConfirmationModal
          isOpen={!!confirmingParticipant}
          participant={confirmingParticipant}
          editingClosed={editingClosed}
          christmasEventMode={christmasEventMode}
          onClose={() => setConfirmingParticipant(null)}
          onConfirm={handleConfirmParticipantDialog}
        />
      )}

      {/* Footer */}
      <Footer />
    </div>
  );
};
