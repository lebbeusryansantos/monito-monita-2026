'use client';

import React, { useState } from 'react';
import { UserCheck, Sparkles, ArrowRight, HeartHandshake } from 'lucide-react';
import { Participant, FamilyGroup } from '../types';

interface PinLoginProps {
  participants: Participant[];
  groups: FamilyGroup[];
  onLoginSuccess: (participant: Participant) => void;
}

export const PinLogin: React.FC<PinLoginProps> = ({
  participants,
  groups,
  onLoginSuccess,
}) => {
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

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
    <div className="max-w-md mx-auto my-4 sm:my-8 px-1 sm:px-0">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-[#e5ded3] overflow-hidden">
        {/* Festive Header */}
        <div className="bg-gradient-to-r from-[#991b1b] via-[#b91c1c] to-[#7f1d1d] text-white p-5 sm:p-6 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mx-auto border border-white/20">
            <UserCheck className="w-6 h-6 text-amber-200" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">Choose Your Name</h2>
          <p className="text-rose-100 text-xs">
            Select your name from the family roster to view or submit your 2026 Christmas wishlist.
          </p>
        </div>

        {/* Selection Form */}
        <form onSubmit={handleSelectParticipant} className="p-4 sm:p-8 space-y-4 sm:space-y-5">
          {/* Pre-Registered Name Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Find Your Name in the Family Roster <span className="text-rose-600">*</span>
            </label>
            <select
              value={selectedParticipantId}
              onChange={(e) => {
                setSelectedParticipantId(e.target.value);
                setError(null);
              }}
              className="w-full px-3 py-2.5 sm:px-3.5 sm:py-3 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#991b1b] focus:border-transparent font-semibold shadow-2xs"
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
            <span className="text-[11px] text-stone-400 block">
              All {participants.length} registered members across {groups.length} groups are listed.
            </span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <span className="font-bold">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-3 sm:py-3.5 bg-[#0f4c3a] hover:bg-[#092f24] text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 hover:shadow-lg cursor-pointer"
          >
            <span>Continue to My Wishlist</span>
            <ArrowRight className="w-4 h-4 text-amber-300" />
          </button>
        </form>

        {/* Friendly Trust Reminder Banner */}
        <div className="bg-[#FAF7F2] p-5 border-t border-[#e5ded3] space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
            <HeartHandshake className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Family Honor System 🎄</span>
          </div>
          <p className="text-[11px] text-stone-500 leading-relaxed">
            No PIN or password required! Please choose only your own name to view, submit, or update your personal wishlist.
          </p>
        </div>
      </div>
    </div>
  );
};
