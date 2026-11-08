'use client';

import React, { useState } from 'react';
import { UserCheck, Users, X, HelpCircle, Loader2 } from 'lucide-react';
import { Participant } from '../types';
import { recordEditAcknowledgmentAction } from '../app/actions/wishlist';

interface EditConfirmationModalProps {
  isOpen: boolean;
  participant: Participant | null;
  onClose: () => void;
  onConfirm: (participant: Participant, acknowledgmentType: 'self' | 'behalf') => void;
}

export const EditConfirmationModal: React.FC<EditConfirmationModalProps> = ({
  isOpen,
  participant,
  onClose,
  onConfirm,
}) => {
  const [isRecording, setIsRecording] = useState(false);

  if (!isOpen || !participant) return null;

  const hasExistingWishlist = Boolean(participant.activeWishlist);

  const handleSelectOption = async (type: 'self' | 'behalf') => {
    setIsRecording(true);
    try {
      // Record server-authoritative acknowledgment type & timestamp
      await recordEditAcknowledgmentAction(participant.id, type);
    } catch (err) {
      console.error('[EditConfirmation] Failed to record acknowledgment on server:', err);
    } finally {
      setIsRecording(false);
      onConfirm(participant, type);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/65 backdrop-blur-xs animate-in fade-in overflow-y-auto"
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-stone-200 space-y-5 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto my-auto">
        {/* Header Strip */}
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
            <HelpCircle className="w-6 h-6" />
          </div>
          <button
            onClick={onClose}
            disabled={isRecording}
            className="text-stone-400 hover:text-stone-600 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Title & Guidance */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
            {participant.groupName}
          </span>
          <h2 id="edit-dialog-title" className="text-xl sm:text-2xl font-black text-stone-900 leading-tight">
            Are you sure you are {participant.name}?
          </h2>
          <p className="text-xs text-stone-600 leading-relaxed pt-1">
            {hasExistingWishlist
              ? 'Please confirm who is accessing this wishlist before making changes.'
              : 'Please confirm who is submitting this wishlist.'}
          </p>
          <p className="text-xs font-semibold text-stone-800">
            {hasExistingWishlist
              ? `Are you ${participant.name}, or are you editing on their behalf?`
              : `Are you ${participant.name}, or are you submitting on their behalf?`}
          </p>
        </div>

        {/* Action Choice Buttons */}
        <div className="space-y-2.5 pt-1">
          {/* Option 1: I'm [Participant Name] */}
          <button
            type="button"
            disabled={isRecording}
            onClick={() => handleSelectOption('self')}
            className="w-full p-3.5 sm:p-4 rounded-xl border-2 border-emerald-600/30 hover:border-emerald-700 bg-emerald-50/60 hover:bg-emerald-100/70 text-left transition-all flex items-center justify-between gap-3 group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs sm:text-sm font-bold text-stone-900 block group-hover:text-emerald-950">
                  I&apos;m {participant.name}
                </span>
                <span className="text-[11px] text-stone-500">
                  {hasExistingWishlist ? 'I am editing my own wishlist' : 'I am submitting my own wishlist'}
                </span>
              </div>
            </div>
            {isRecording ? (
              <Loader2 className="w-4 h-4 text-emerald-700 animate-spin" />
            ) : (
              <span className="text-xs font-bold text-emerald-800 group-hover:translate-x-0.5 transition-transform">
                Continue &rarr;
              </span>
            )}
          </button>

          {/* Option 2: I'm editing for [Participant Name] / on behalf */}
          <button
            type="button"
            disabled={isRecording}
            onClick={() => handleSelectOption('behalf')}
            className="w-full p-3.5 sm:p-4 rounded-xl border-2 border-amber-500/30 hover:border-amber-600 bg-amber-50/60 hover:bg-amber-100/70 text-left transition-all flex items-center justify-between gap-3 group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs sm:text-sm font-bold text-stone-900 block group-hover:text-amber-950">
                  {hasExistingWishlist
                    ? `I'm editing for ${participant.name}`
                    : `I'm submitting for ${participant.name}`}
                </span>
                <span className="text-[11px] text-stone-500">
                  Assisting family member or proxy
                </span>
              </div>
            </div>
            {isRecording ? (
              <Loader2 className="w-4 h-4 text-amber-700 animate-spin" />
            ) : (
              <span className="text-xs font-bold text-amber-800 group-hover:translate-x-0.5 transition-transform">
                Continue &rarr;
              </span>
            )}
          </button>
        </div>

        {/* Footer / Cancel Option */}
        <div className="pt-2 border-t border-stone-200 flex justify-end">
          <button
            type="button"
            disabled={isRecording}
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-xs hover:bg-stone-50 transition-colors cursor-pointer text-center"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
