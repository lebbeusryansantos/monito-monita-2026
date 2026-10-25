'use client';

import React, { useState } from 'react';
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

  // Compute counts
  const sharedCount = participants.filter((p) => !!p.activeWishlist).length;

  // Handle participant login from selection screen
  const handleLoginSuccess = (p: Participant) => {
    // Find freshest participant instance from state
    const fresh = participants.find((item) => item.id === p.id) || p;
    setCurrentParticipant(fresh);
    setActiveTab('submit');
  };

  const handleLogout = () => {
    setCurrentParticipant(null);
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
            onOpenSubmitWishlist={() => setActiveTab('submit')}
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
                participant={currentParticipant}
                onSaveWishlist={handleSaveWishlist}
                onBackToCatalog={() => setActiveTab('catalog')}
                onLogout={handleLogout}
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
          />
        )}
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
};
