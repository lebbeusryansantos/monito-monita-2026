'use client';

import React, { useState } from 'react';
import { Navbar } from '../components/Navbar';
import { FamilyCatalog } from '../components/FamilyCatalog';
import { PinLogin } from '../components/PinLogin';
import { WishlistForm } from '../components/WishlistForm';
import { OrganizerDashboard } from '../components/OrganizerDashboard';
import { Footer } from '../components/Footer';
import { INITIAL_PARTICIPANTS, FAMILY_GROUPS } from '../data/mockData';
import { Participant, WishlistItem } from '../types';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'catalog' | 'submit' | 'organizer'>('catalog');
  const [participants, setParticipants] = useState<Participant[]>(INITIAL_PARTICIPANTS);
  const [currentParticipant, setCurrentParticipant] = useState<Participant | null>(null);

  // Compute counts
  const approvedCount = participants.filter((p) => {
    if (!p.activeWishlist) return false;
    return p.activeWishlist.status === 'approved' || !!p.activeWishlist.previousApprovedVersion;
  }).length;

  const pendingCount = participants.filter(
    (p) => p.activeWishlist?.status === 'pending'
  ).length;

  // Handle participant login from PIN screen
  const handleLoginSuccess = (p: Participant) => {
    // Find freshest participant instance from state
    const fresh = participants.find((item) => item.id === p.id) || p;
    setCurrentParticipant(fresh);
    setActiveTab('submit');
  };

  const handleLogout = () => {
    setCurrentParticipant(null);
  };

  // Participant saves/updates wishlist (moves to pending for organizer review)
  const handleSaveWishlist = (updatedItem: WishlistItem) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === updatedItem.participantId) {
          const updated = {
            ...p,
            activeWishlist: updatedItem,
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

  // Organizer approves wishlist
  const handleApproveWishlist = (participantId: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId && p.activeWishlist) {
          const approvedItem: WishlistItem = {
            ...p.activeWishlist,
            status: 'approved',
            previousApprovedVersion: undefined, // New revision is now live!
          };
          const updated = { ...p, activeWishlist: approvedItem };
          if (currentParticipant?.id === p.id) {
            setCurrentParticipant(updated);
          }
          return updated;
        }
        return p;
      })
    );
  };

  // Organizer rejects wishlist with feedback
  const handleRejectWishlist = (participantId: string, reason: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id === participantId && p.activeWishlist) {
          const rejectedItem: WishlistItem = {
            ...p.activeWishlist,
            status: 'rejected',
            rejectionReason: reason,
          };
          const updated = { ...p, activeWishlist: rejectedItem };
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
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentParticipant={currentParticipant}
        onLogout={handleLogout}
        pendingCount={pendingCount}
        approvedCount={approvedCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'catalog' && (
          <FamilyCatalog
            participants={participants}
            groups={FAMILY_GROUPS}
            onOpenSubmitWishlist={() => setActiveTab('submit')}
          />
        )}

        {activeTab === 'submit' && (
          <div>
            {!currentParticipant ? (
              <PinLogin
                participants={participants}
                groups={FAMILY_GROUPS}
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
}
