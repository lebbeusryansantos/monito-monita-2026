'use client';

import React from 'react';
import { Tag, Sparkles, Check, ChevronRight, Edit3 } from 'lucide-react';
import { Participant, WishlistItem } from '../types';

interface GiftCardProps {
  participant: Participant;
  item: WishlistItem;
  onClick: () => void;
  onEditWishlist?: (participant: Participant) => void;
}

export const GiftCard: React.FC<GiftCardProps> = ({
  participant,
  item,
  onClick,
  onEditWishlist,
}) => {
  const hasExcess = item.excess > 0;

  return (
    <div className="relative h-full bg-white rounded-2xl border border-[#e8e2d8] shadow-xs hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between md:hover:-translate-y-1 hover:border-amber-300">
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        aria-label={`View wishlist details for ${participant.name}: ${item.giftName}`}
        className="group cursor-pointer flex-1 flex flex-col focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0f4c3a] [-webkit-tap-highlight-color:transparent]"
      >
        {/* Top Banner / Image Section (Consistent aspect ratio & high-contrast dark scrim on every card) */}
        <div className="relative aspect-[16/11] w-full bg-stone-100 overflow-hidden shrink-0">
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.giftName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#f8f5ee] to-[#e6ddcd] text-stone-500">
              <Tag className="w-8 h-8 text-amber-800/45 mb-1" />
              <span className="text-xs font-medium text-stone-600">Wishlist Item</span>
            </div>
          )}

          {/* Subtle top gradient scrim so top badges remain readable on pure white/bright images */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-stone-950/35 via-stone-950/15 to-transparent pointer-events-none"
          />

          {/* Group Pill (Top Left) */}
          <div className="absolute top-3 left-3 max-w-[70%]">
            <span className="inline-block max-w-full truncate bg-stone-950/85 backdrop-blur-md text-amber-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-amber-300/35 shadow-sm">
              {participant.groupName}
            </span>
          </div>

          {/* Surprise Badge (Top Right) */}
          {item.isSurprise && (
            <div className="absolute top-3 right-3 bg-amber-500 text-stone-950 text-[11px] font-extrabold px-2 py-0.5 rounded-full shadow-md flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Surprise
            </div>
          )}

          {/* Consistent dark bottom gradient scrim for guaranteed white-text legibility on bright/white images */}
          <div
            aria-hidden="true"
            data-testid="card-image-bottom-scrim"
            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-stone-950/90 via-stone-950/55 to-transparent pointer-events-none"
          />

          {/* Participant Name & Status on Image */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-white">
            <span className="font-extrabold text-[15px] tracking-wide text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.75)] truncate pr-1">
              {participant.name}
            </span>
            <span className="text-[10px] font-bold text-emerald-50 bg-emerald-950/85 px-2 py-0.5 rounded-md backdrop-blur-xs border border-emerald-400/35 shadow-xs shrink-0">
              Live Wishlist
            </span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
          <div>
            {/* Gift Name (consistent 2-line min height for balanced card alignment) */}
            <h3 className="font-bold text-stone-900 text-base line-clamp-2 min-h-[2.75rem] leading-snug group-hover:text-[#991b1b] transition-colors">
              {item.giftName}
            </h3>

            {/* Considerate Status Badges: EDITED / LATE */}
            {(item.isEdited || item.isLate) && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                {item.isEdited && (
                  <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                    EDITED
                  </span>
                )}
                {item.isLate && (
                  <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80">
                    LATE
                  </span>
                )}
              </div>
            )}

            {/* Subtitle / Group Context */}
            <p className="text-[11px] text-stone-400 font-medium mt-1">
              {participant.groupName} · Family wishlist
            </p>

            {/* Quick Specifications preview */}
            {item.specifications && (
              <p className="text-xs text-stone-500 mt-1 line-clamp-1">
                {item.specifications}
              </p>
            )}
          </div>

          {/* Pricing Box */}
          <div className="pt-2 border-t border-stone-100 flex items-end justify-between">
            <div>
              <div className="text-[11px] text-stone-400 font-medium">
                {item.quantity > 1 ? `₱${item.unitPrice} × ${item.quantity} pcs` : 'Total Price'}
              </div>
              <div className="text-lg font-black text-stone-900">
                ₱{item.totalCost.toLocaleString()}
              </div>
            </div>

            {/* Excess Badge */}
            {hasExcess ? (
              <div className="text-right">
                <span className="inline-block bg-amber-50 text-amber-900 text-[11px] font-bold px-2 py-1 rounded-md border border-amber-300">
                  +₱{item.excess.toLocaleString()} excess
                </span>
                <span className="block text-[10px] text-amber-800 font-medium mt-0.5">
                  shoulder by {participant.name}
                </span>
              </div>
            ) : (
              <div className="text-right">
                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 text-[11px] font-semibold px-2 py-1 rounded-md border border-emerald-300">
                  <Check className="w-3 h-3 text-emerald-700" />
                  Within ₱500
                </span>
              </div>
            )}
          </div>

          {/* View Details Prompt */}
          <div className="pt-1 flex items-center justify-between text-xs text-stone-400 group-hover:text-[#0f4c3a] font-medium transition-colors">
            <span>Click to see specs & stores</span>
            <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      </div>

      {/* Separated Identity Prompt & Action Button */}
      {onEditWishlist && (
        <div className="px-4 pt-3 pb-4 border-t border-stone-100 bg-[#FDFBF7] flex flex-col gap-2">
          <p className="text-xs font-medium text-stone-600 text-center leading-snug">
            Is this your wishlist, <span className="font-semibold text-stone-800">{participant.name}</span>?
          </p>
          <button
            type="button"
            onClick={() => onEditWishlist(participant)}
            aria-label={`Edit wishlist for ${participant.name}`}
            className="w-full min-h-[44px] py-2.5 px-4 bg-[#FAF7F2] hover:bg-amber-100/75 active:bg-amber-100 text-stone-900 hover:text-amber-950 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 border border-[#E7E0D5] hover:border-amber-300 cursor-pointer text-center shadow-2xs select-none [-webkit-user-select:none] [-webkit-touch-callout:none] touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] focus-visible:ring-offset-2"
          >
            <Edit3
              className="w-4 h-4 text-[#0f4c3a] shrink-0 pointer-events-none select-none"
              aria-hidden="true"
            />
            <span className="pointer-events-none select-none leading-tight">Edit My Wishlist</span>
          </button>
        </div>
      )}
    </div>
  );
};
