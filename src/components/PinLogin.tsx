'use client';

import React, { useState } from 'react';
import { Lock, UserCheck, ShieldAlert, Sparkles, KeyRound, ArrowRight } from 'lucide-react';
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
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedParticipantId) {
      setError('Please select your name from the family roster.');
      return;
    }

    const participant = participants.find((p) => p.id === selectedParticipantId);
    if (!participant) {
      setError('Participant not found.');
      return;
    }

    // Prototype PIN verification demonstration (1234 or matching participant's mock pin)
    if (pin.trim() !== participant.pin && pin.trim() !== '1234') {
      setError('Invalid PIN code. For this prototype, use demo PIN: 1234');
      return;
    }

    onLoginSuccess(participant);
  };

  const quickLoginAs = (participantId: string) => {
    const p = participants.find((item) => item.id === participantId);
    if (p) {
      setSelectedParticipantId(p.id);
      setPin(p.pin);
      onLoginSuccess(p);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8">
      <div className="bg-white rounded-3xl shadow-xl border border-[#e5ded3] overflow-hidden">
        {/* Header Ribbon */}
        <div className="bg-gradient-to-r from-[#991b1b] via-[#b91c1c] to-[#7f1d1d] text-white p-6 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mx-auto border border-white/20">
            <Lock className="w-6 h-6 text-amber-200" />
          </div>
          <h2 className="text-2xl font-black tracking-tight">Participant Verification</h2>
          <p className="text-rose-100 text-xs">
            Enter your organizer-assigned 4-digit PIN to submit or edit your wishlist.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleLogin} className="p-6 sm:p-8 space-y-5">
          {/* Pre-Registered Name Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              1. Find Your Name in the Roster <span className="text-rose-600">*</span>
            </label>
            <select
              value={selectedParticipantId}
              onChange={(e) => {
                setSelectedParticipantId(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#991b1b] focus:border-transparent font-medium"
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
              Names are pre-registered by the organizer per Directive protocols.
            </span>
          </div>

          {/* 4-digit PIN Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                2. Enter Private 4-Digit PIN <span className="text-rose-600">*</span>
              </label>
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                Demo PIN: 1234
              </span>
            </div>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                maxLength={4}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''));
                  setError(null);
                }}
                placeholder="• • • •"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 text-center tracking-widest text-lg font-mono focus:outline-hidden focus:ring-2 focus:ring-[#991b1b] focus:border-transparent bg-stone-50/50"
              />
            </div>
            <span className="text-[11px] text-stone-400 block">
              Assigned privately to prevent unauthorized editing by other family members.
            </span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-3 bg-[#0f4c3a] hover:bg-[#092f24] text-white font-bold text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 hover:shadow-lg"
          >
            <UserCheck className="w-4 h-4 text-amber-300" />
            <span>Verify & Access My Wishlist</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Quick Demo Login Personas */}
        <div className="bg-[#FAF7F2] p-6 border-t border-[#e5ded3] space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Quick Demo Profiles (One-Click Testing)</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              onClick={() => quickLoginAs('p-mateo')}
              className="p-2.5 text-left bg-white rounded-lg border border-stone-200 hover:border-amber-400 hover:bg-amber-50/40 transition-colors"
            >
              <strong className="block text-stone-900">Mateo (Approved)</strong>
              <span className="text-[10px] text-stone-500">Mandaluyong • ₱982</span>
            </button>
            <button
              onClick={() => quickLoginAs('p-lucas')}
              className="p-2.5 text-left bg-white rounded-lg border border-stone-200 hover:border-amber-400 hover:bg-amber-50/40 transition-colors"
            >
              <strong className="block text-stone-900">Lucas (Pending Edit)</strong>
              <span className="text-[10px] text-stone-500">Laguna • Version continuity</span>
            </button>
            <button
              onClick={() => quickLoginAs('p-teresa')}
              className="p-2.5 text-left bg-white rounded-lg border border-stone-200 hover:border-amber-400 hover:bg-amber-50/40 transition-colors"
            >
              <strong className="block text-stone-900">Teresa (Rejected)</strong>
              <span className="text-[10px] text-stone-500">Nueve House • Needs fix</span>
            </button>
            <button
              onClick={() => quickLoginAs('p-lorenz')}
              className="p-2.5 text-left bg-white rounded-lg border border-stone-200 hover:border-amber-400 hover:bg-amber-50/40 transition-colors"
            >
              <strong className="block text-stone-900">Lorenz (Approved)</strong>
              <span className="text-[10px] text-stone-500">Cuevas-Villanueva • ₱680</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
