'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from './Navbar';
import { FamilyCatalog } from './FamilyCatalog';
import { PinLogin } from './PinLogin';
import { WishlistForm } from './WishlistForm';
import { OrganizerDashboard } from './OrganizerDashboard';
import { Footer } from './Footer';
import { Participant, WishlistItem, FamilyGroup } from '../types';
import type { CatalogDataSource } from '../lib/data/catalog';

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

  // Feature 1: Clear submission success feedback displayed in catalog after automatic logout
  const [submissionSuccessNotification, setSubmissionSuccessNotification] = useState<{
    participantName: string;
    giftName: string;
    isOverwrite: boolean;
  } | null>(null);

  // Feature 3: Active editor acknowledgment tracked per participant
  const [activeAcknowledgment, setActiveAcknowledgment] = useState<Record<string, 'self' | 'behalf'>>({});

  // Compute counts
  const sharedCount = participants.filter((p) => !!p.activeWishlist).length;

  // Restore selected participant from URL query param (?participant=) or sessionStorage on mount
  useEffect(() => {
    try {
      const searchParam = new URLSearchParams(window.location.search).get('participant');
      const savedId = searchParam || sessionStorage.getItem('mm_selected_participant_id');
      if (savedId) {
        const found = participants.find((p) => p.id === savedId);
        if (found) {
          setCurrentParticipant(found);
          if (searchParam) {
            setActiveTab('submit');
            window.scrollTo({ top: 0, behavior: 'instant' });
          }
        }
      }
    } catch {
      // Safe fallback for SSR or restricted browser environments
    }
  }, [participants]);

  // Always scroll to top when changing tabs so the user lands cleanly at the top of the destination view
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  // Handle participant login from selection screen ("Choose Your Name")
  const handleLoginSuccess = (p: Participant) => {
    // Find freshest participant instance from state
    const fresh = participants.find((item) => item.id === p.id) || p;
    setCurrentParticipant(fresh);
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
  };

  // Direct submission flow: bypasses "Choose Your Name" when clicking "Are you X? Submit here ->"
  // or when clicking "Are you X? Edit your wishlist here" (Feature 2 & 3)
  const handleOpenSubmitWishlist = (p?: Participant, acknowledgment?: 'self' | 'behalf') => {
    if (p) {
      const fresh = participants.find((item) => item.id === p.id) || p;
      setCurrentParticipant(fresh);
      if (acknowledgment) {
        setActiveAcknowledgment((prev) => ({ ...prev, [fresh.id]: acknowledgment }));
      }
      try {
        sessionStorage.setItem('mm_selected_participant_id', fresh.id);
        const url = new URL(window.location.href);
        url.searchParams.set('participant', fresh.id);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Safe fallback
      }
    }
    setActiveTab('submit');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleLogout = () => {
    setCurrentParticipant(null);
    try {
      sessionStorage.removeItem('mm_selected_participant_id');
      const url = new URL(window.location.href);
      url.searchParams.delete('participant');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Safe fallback
    }
  };

  // Feature 1: Automatic Logout After Successful Submission
  // Validates and confirms save, logs out participant, displays clear success notification,
  // and returns participant cleanly to the public catalog.
  const handleSubmissionSuccess = (item: WishlistItem, isOverwrite: boolean) => {
    // 1. Update in-memory roster with saved wishlist item
    handleSaveWishlist(item);

    // 2. Identify participant name for notification
    const matched = participants.find((p) => p.id === item.participantId);
    const participantName = matched?.name || currentParticipant?.name || 'Participant';

    // 3. Automatically sign out the participant
    handleLogout();

    // 4. Set prominent success notification banner for the catalog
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
        onLogout={handleLogout}
        pendingCount={0}
        approvedCount={sharedCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 sm:pb-8">
        {activeTab === 'catalog' && (
          <FamilyCatalog
            participants={participants}
            groups={groups}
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
            ) : (
              <WishlistForm
                key={currentParticipant.id}
                participant={currentParticipant}
                onSaveWishlist={handleSaveWishlist}
                onBackToCatalog={() => setActiveTab('catalog')}
                onLogout={handleLogout}
                onSubmissionSuccess={handleSubmissionSuccess}
                initialEditorAcknowledgment={activeAcknowledgment[currentParticipant.id]}
              />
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

      {/* Footer */}
      <Footer />
    </div>
  );
};
