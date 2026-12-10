'use client';

import React, { useState, useEffect, useRef } from 'react';
import { UserCheck, FileEdit, ArrowRight, X, CheckCircle2 } from 'lucide-react';
import { Navbar } from './Navbar';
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

interface HomeClientProps {
  initialParticipants: Participant[];
  initialGroups: FamilyGroup[];
  dataSource: CatalogDataSource;
  errorMessage?: string;
}

export const HomeClient: React.FC<HomeClientProps> = ({
  initialParticipants,
  initialGroups,
  dataSource,
  errorMessage,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'submit' | 'organizer'>('catalog');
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

  // Draft Resume Prompt (reassuring banner when returning to an unfinished draft on this browser)
  const [resumableDraft, setResumableDraft] = useState<{
    participant: Participant;
    draft: WishlistDraftRecord;
  } | null>(null);
  const [dismissedResumePrompt, setDismissedResumePrompt] = useState<boolean>(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState<{
    participantName: string;
    syncedToServer: boolean;
  } | null>(null);

  // Compute counts
  const sharedCount = participants.filter((p) => !!p.activeWishlist).length;

  // Guard so URL navigation triggers (e.g. ?tab=submit from /rules) only run once on arrival
  const hasHandledInitialRouteRef = useRef<boolean>(false);

  // Restore selected participant from URL query param (?participant=) or sessionStorage on mount,
  // and handle navigation intents such as ?tab=submit (or legacy ?participant=choose) from /rules.
  useEffect(() => {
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

        if (isSubmitIntent && !hasHandledInitialRouteRef.current) {
          hasHandledInitialRouteRef.current = true;
          // Clear transient trigger parameters so refreshes/tab switches do not re-trigger
          url.searchParams.delete('tab');
          if (rawParticipantParam === 'choose') {
            url.searchParams.delete('participant');
          }
          window.history.replaceState({}, '', url.toString());

          setActiveTab('submit');
          if (found) {
            // Preserve existing identity confirmation gate before opening edit/submit form
            setConfirmingParticipant(found);
          }
        }
      } catch {
        // Safe fallback for SSR or restricted browser environments
      }
    });
    return () => {
      cancelled = true;
    };
  }, [participants]);

  // Always scroll to top when changing tabs so the user lands cleanly at the top of the destination view
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  // Detect any unfinished local draft so returning participants can immediately resume where they left off
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const found = findMostRecentLocalDraft(participants);
      setResumableDraft(found);
    });
    return () => {
      cancelled = true;
    };
  }, [participants, activeTab]);

  const handleSaveAndFinishLater = (participantName: string, syncedToServer: boolean) => {
    setDraftSavedNotice({ participantName, syncedToServer });
    setDismissedResumePrompt(false);
    setActiveTab('catalog');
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
  const handleSubmissionSuccess = (item: WishlistItem, isOverwrite: boolean) => {
    // 1. Update in-memory roster with saved wishlist item
    handleSaveWishlist(item);

    // 2. Identify participant name for notification
    const matched = participants.find((p) => p.id === item.participantId);
    const participantName = matched?.name || currentParticipant?.name || 'Participant';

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

    // 5. Return to public family catalog
    setActiveTab('catalog');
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
        setActiveTab={setActiveTab}
        currentParticipant={currentParticipant}
        onLogout={handleSwitchParticipant}
        onOpenMyWishlist={() => handleOpenSubmitWishlist()}
        pendingCount={0}
        approvedCount={sharedCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-8">
        {/* Draft Saved Reassurance Banner (shown right after clicking Save and Finish Later) */}
        {activeTab === 'catalog' && draftSavedNotice && (
          <div
            role="status"
            className="mb-5 bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs sm:text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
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

        {/* Welcome Back / Continue Unfinished Draft Prompt (shown on returning visits) */}
        {resumableDraft &&
          !draftSavedNotice &&
          !dismissedResumePrompt &&
          (activeTab === 'catalog' || (activeTab === 'submit' && (!currentParticipant || !isAuthorizedToEdit))) && (
            <div
              role="status"
              className="mb-5 bg-emerald-50 border border-emerald-300 rounded-2xl p-4 text-xs sm:text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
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

        {activeTab === 'catalog' && (
          <FamilyCatalog
            participants={participants}
            groups={groups}
            currentParticipant={currentParticipant}
            onSwitchParticipant={handleSwitchParticipant}
            onOpenSubmitWishlist={handleOpenSubmitWishlist}
            submissionSuccessNotification={submissionSuccessNotification}
            onDismissNotification={() => setSubmissionSuccessNotification(null)}
          />
        )}

        {activeTab === 'submit' && (
          <div>
            {!currentParticipant ? (
              <PinLogin
                participants={participants}
                groups={groups}
                onLoginSuccess={handleLoginSuccess}
              />
            ) : isAuthorizedToEdit ? (
              <WishlistForm
                key={currentParticipant.id}
                participant={currentParticipant}
                onSaveWishlist={handleSaveWishlist}
                onBackToCatalog={() => setActiveTab('catalog')}
                onLogout={handleSwitchParticipant}
                onSubmissionSuccess={handleSubmissionSuccess}
                onSaveAndFinishLater={handleSaveAndFinishLater}
                initialEditorAcknowledgment={activeAcknowledgment[currentParticipant.id]}
              />
            ) : (
              <div className="max-w-md mx-auto bg-white rounded-2xl p-6 border border-[#e5ded3] shadow-xs text-center space-y-4 my-8">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center mx-auto">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                    {currentParticipant.groupName}
                  </span>
                  <h2 className="text-xl font-black text-stone-900 mt-2">
                    {currentParticipant.name}&apos;s Wishlist
                  </h2>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                    You are viewing as {currentParticipant.name}. Please confirm who is submitting or editing before accessing the form.
                  </p>
                </div>
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingParticipant(currentParticipant)}
                    className="w-full py-2.5 px-4 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
                  >
                    Confirm &amp; Proceed to Wishlist Form &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchParticipant}
                    className="w-full py-2 px-4 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl border border-stone-200 transition-colors cursor-pointer"
                  >
                    Switch Participant
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="w-full py-1.5 text-xs text-stone-400 hover:text-stone-600 transition-colors cursor-pointer"
                  >
                    Back to Catalog
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'organizer' && (
          <OrganizerDashboard
            participants={participants}
            onApproveWishlist={handleApproveWishlist}
            onRejectWishlist={handleRejectWishlist}
            onToggleFulfillment={handleToggleFulfillment}
            onUpdatePickedBy={handleUpdatePickedBy}
            onDeleteWishlist={handleDeleteWishlist}
          />
        )}
      </main>

      {/* Identity Confirmation Modal across all entry points (Features 1, 2, & 6) */}
      {confirmingParticipant && (
        <EditConfirmationModal
          isOpen={!!confirmingParticipant}
          participant={confirmingParticipant}
          onClose={() => setConfirmingParticipant(null)}
          onConfirm={handleConfirmParticipantDialog}
        />
      )}

      {/* Footer */}
      <Footer />
    </div>
  );
};
