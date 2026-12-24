'use client';

import React, { useState } from 'react';
import { Tag, Sparkles, Check, ChevronRight, Edit3, Gift, Clock } from 'lucide-react';
import { Participant, WishlistItem } from '../types';
import { DeadlineRemaining } from '../lib/constants/deadline';
import {
  SubmissionTimingBadge,
  EditStatusBadge,
  UnsubmittedCompactBadge,
} from './CatalogStatusBadges';

interface CatalogListViewProps {
  participants: Participant[];
  deadlineStatus: DeadlineRemaining;
  onSelectWishlist: (participant: Participant, item: WishlistItem) => void;
  onEditOrSubmit?: (participant: Participant) => void;
}

const ListItemThumbnail: React.FC<{ imageUrl?: string; alt: string }> = ({ imageUrl, alt }) => {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br from-[#f8f5ee] to-[#ece5d8] border border-[#e8e2d8] flex items-center justify-center shrink-0 text-amber-700/50"
    >
      <Tag className="w-5 h-5" />
    </div>
  );
};

export const CatalogListView: React.FC<CatalogListViewProps> = ({
  participants,
  deadlineStatus,
  onSelectWishlist,
  onEditOrSubmit,
}) => {
  return (
    <div className="space-y-2.5" role="list" aria-label="Family wishlist list view">
      {participants.map((p) => {
        const item = p.activeWishlist;

        // Case A: Submitted wishlist row
        if (item) {
          const hasExcess = item.excess > 0;
          return (
            <div
              key={`${p.id}-${item.id}`}
              role="listitem"
              onClick={() => onSelectWishlist(p, item)}
              className="group bg-white rounded-2xl border border-[#e8e2d8] hover:border-amber-300 hover:shadow-md transition-all p-3 sm:p-4 cursor-pointer flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
            >
              {/* Left + Middle: Thumbnail and Gift Summary */}
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <ListItemThumbnail imageUrl={item.imageUrl} alt={item.giftName} />

                <div className="min-w-0 flex-1 space-y-1">
                  {/* Recipient & Group */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold text-stone-900 text-sm sm:text-base leading-tight">
                      {p.name}
                    </span>
                    <span className="bg-stone-100 text-stone-700 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full border border-stone-200">
                      {p.groupName}
                    </span>
                    {item.isSurprise && (
                      <span className="inline-flex items-center gap-0.5 bg-amber-100 text-amber-950 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-300">
                        <Sparkles className="w-2.5 h-2.5 text-amber-700" />
                        <span>Surprise</span>
                      </span>
                    )}
                  </div>

                  {/* Gift Name (keyboard-accessible trigger for GiftDetailModal) */}
                  <div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectWishlist(p, item);
                      }}
                      className="text-left font-bold text-stone-800 group-hover:text-[#991b1b] text-sm sm:text-[15px] leading-snug break-words transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] rounded-sm"
                    >
                      {item.giftName}
                    </button>
                    {item.specifications && (
                      <p className="text-xs text-stone-500 line-clamp-1 mt-0.5 break-words">
                        {item.specifications}
                      </p>
                    )}
                  </div>

                  {/* Consistent Status Badges: Submission Timing + Edit Status (both visible simultaneously) */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <SubmissionTimingBadge item={item} />
                    <EditStatusBadge item={item} />
                  </div>
                </div>
              </div>

              {/* Right Side: Pricing, Excess & Compact Actions */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-stone-100 shrink-0">
                <div className="sm:text-right">
                  <div className="text-base sm:text-lg font-black text-stone-900 leading-tight">
                    ₱{item.totalCost.toLocaleString()}
                  </div>
                  {item.quantity > 1 && (
                    <div className="text-[10px] text-stone-400 font-medium">
                      ₱{item.unitPrice.toLocaleString()} × {item.quantity} pcs
                    </div>
                  )}
                  <div className="mt-1">
                    {hasExcess ? (
                      <span className="inline-block bg-amber-50 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded-md border border-amber-300 whitespace-nowrap">
                        +₱{item.excess.toLocaleString()} excess
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 text-[10px] font-semibold px-2 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap">
                        <Check className="w-2.5 h-2.5 text-emerald-700" />
                        <span>Within ₱500</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {onEditOrSubmit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditOrSubmit(p);
                      }}
                      aria-label={`Edit wishlist for ${p.name}`}
                      className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 py-2 bg-[#FAF7F2] hover:bg-amber-100/70 text-stone-800 hover:text-amber-950 rounded-xl text-xs font-bold border border-[#E7E0D5] hover:border-amber-300 transition-colors cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0 pointer-events-none" aria-hidden="true" />
                      <span className="pointer-events-none">Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectWishlist(p, item);
                    }}
                    aria-label={`View gift details for ${p.name}`}
                    className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 py-2 bg-stone-100 hover:bg-[#0f4c3a] text-stone-800 hover:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]"
                  >
                    <span className="pointer-events-none">Details</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 pointer-events-none" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        }

        // Case B: Unsubmitted participant row
        return (
          <div
            key={p.id}
            role="listitem"
            className="bg-white rounded-2xl border border-dashed border-stone-300 hover:border-amber-400 p-3 sm:p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700 shrink-0"
              >
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-extrabold text-stone-900 text-sm sm:text-base leading-tight">
                    {p.name}
                  </span>
                  <span className="bg-stone-100 text-stone-700 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full border border-stone-200">
                    {p.groupName}
                  </span>
                  <UnsubmittedCompactBadge deadlineStatus={deadlineStatus} />
                </div>
                <p className="text-xs text-stone-500">
                  {deadlineStatus.isPassed
                    ? 'No wishlist submitted yet (late submissions are still accepted).'
                    : 'No wishlist submitted yet.'}
                </p>
              </div>
            </div>

            {onEditOrSubmit && (
              <button
                type="button"
                onClick={() => onEditOrSubmit(p)}
                aria-label={`Submit wishlist for ${p.name}`}
                className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 bg-[#FAF7F2] hover:bg-amber-100/70 text-stone-800 hover:text-amber-950 rounded-xl text-xs font-bold border border-[#E7E0D5] hover:border-amber-300 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]"
              >
                <Gift className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0 pointer-events-none" aria-hidden="true" />
                <span className="pointer-events-none">Submit My Wishlist</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
