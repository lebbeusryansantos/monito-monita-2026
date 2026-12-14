'use client';

import React, { useState } from 'react';
import { UserCheck, ArrowRight, ArrowLeft, HeartHandshake, CheckCircle2, Clock } from 'lucide-react';
import { Participant, FamilyGroup } from '../types';

interface PinLoginProps {
  participants: Participant[];
  groups: FamilyGroup[];
  initialParticipantId?: string;
  onLoginSuccess: (participant: Participant) => void;
  onBackToHome?: () => void;
}

export const PinLogin: React.FC<PinLoginProps> = ({
  participants,
  groups,
  initialParticipantId = '',
  onLoginSuccess,
  onBackToHome,
}) => {
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(initialParticipantId);
  const [error, setError] = useState<string | null>(null);

  const selectedParticipant = selectedParticipantId
    ? participants.find((p) => p.id === selectedParticipantId) ?? null
    : null;

  const handleSelectParticipant = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedParticipantId) {
      setError('Please choose your name from the dropdown to continue.');
      return;
    }

    const participant = participants.find((p) => p.id === selectedParticipantId);
    if (!participant) {
      setError('Participant not found. Please try again.');
      return;
    }

    onLoginSuccess(participant);
  };

  return (
    <div className="max-w-lg mx-auto my-2 sm:my-8 px-1 sm:px-0">
      {onBackToHome && (
        <div className="mb-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-[#e5ded3] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Home</span>
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-[#e5ded3] overflow-hidden">
        {/* Festive Header */}
        <div className="bg-gradient-to-r from-[#991b1b] via-[#b91c1c] to-[#7f1d1d] text-white p-5 sm:p-7 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mx-auto border border-white/20">
            <UserCheck className="w-6 h-6 text-amber-200" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Submit or Edit Your Wishlist
          </h1>
          <p className="text-rose-100 text-xs sm:text-sm leading-relaxed max-w-sm mx-auto">
            Select your name below to submit a new wishlist or update your existing gift request.
          </p>
        </div>

        {/* Selection Form */}
        <form onSubmit={handleSelectParticipant} className="p-5 sm:p-8 space-y-5">
          {/* Pre-Registered Name Selector */}
          <div className="space-y-2">
            <label
              htmlFor="participant-name-select"
              className="block text-xs sm:text-sm font-bold text-stone-800"
            >
              Select Your Name <span className="text-rose-600">*</span>
            </label>
            <select
              id="participant-name-select"
              value={selectedParticipantId}
              onChange={(e) => {
                setSelectedParticipantId(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[48px] px-3.5 py-3 rounded-xl border border-stone-300 bg-white text-stone-900 text-sm sm:text-base focus:outline-hidden focus:ring-2 focus:ring-[#991b1b] focus:border-transparent font-semibold shadow-2xs cursor-pointer"
            >
              <option value="">-- Choose your name --</option>
              {groups.map((grp) => {
                const members = participants.filter((p) => p.groupId === grp.id);
                if (members.length === 0) return null;
                return (
                  <optgroup key={grp.id} label={`${grp.code}: ${grp.name}`}>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({grp.name})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <span className="text-xs text-stone-500 block">
              All {participants.length} registered family members across {groups.length} family groups are listed.
            </span>
          </div>

          {/* Helpful Status Preview for Selected Name */}
          {selectedParticipant && (
            <div
              className={`rounded-xl p-3.5 border text-xs sm:text-sm flex items-start gap-2.5 ${
                selectedParticipant.activeWishlist
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50/80 border-amber-200 text-amber-950'
              }`}
            >
              {selectedParticipant.activeWishlist ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold">
                  {selectedParticipant.name} • {selectedParticipant.groupName}
                </p>
                <p className="text-xs opacity-90 mt-0.5">
                  {selectedParticipant.activeWishlist
                    ? 'You already have a submitted wishlist. Continue to review or edit it.'
                    : 'No wishlist submitted yet. Continue to submit your 2026 wishlist.'}
                </p>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-2"
            >
              <span className="font-bold">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full min-h-[48px] py-3.5 px-4 bg-[#0f4c3a] hover:bg-[#092f24] text-white font-bold text-sm sm:text-base rounded-xl transition-all shadow-md flex items-center justify-center gap-2 hover:shadow-lg cursor-pointer"
          >
            <span>
              {selectedParticipant?.activeWishlist
                ? 'Continue to Edit Wishlist'
                : 'Continue to Wishlist Form'}
            </span>
            <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
          </button>
        </form>

        {/* Friendly Trust Reminder Banner */}
        <div className="bg-[#FAF7F2] p-5 border-t border-[#e5ded3] space-y-1.5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-stone-700">
            <HeartHandshake className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Family Honor System</span>
          </div>
          <p className="text-xs text-stone-500 leading-relaxed">
            No PIN or password required. Please choose your own name (or confirm if you are helping a family member) before editing.
          </p>
        </div>
      </div>
    </div>
  );
};
