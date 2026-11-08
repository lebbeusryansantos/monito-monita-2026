'use client';

import React from 'react';
import { Tag, Sparkles, Check, ChevronRight, Edit3, Clock } from 'lucide-react';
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
  const isLate = Boolean(item.isLate);

  return (
    <div
      onClick={onClick}
      className="group relative bg-white rounded-2xl border border-[#e8e2d8] shadow-xs hover:shadow-xl transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between hover:-translate-y-1 hover:border-amber-300"
    >
      <div>
        {/* Top Banner / Image Section */}
        <div className="relative h-48 w-full bg-stone-100 overflow-hidden">
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.giftName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#f8f5ee] to-[#ece5d8] text-stone-400">
              <Tag className="w-8 h-8 text-amber-700/40 mb-1" />
              <span className="text-xs font-medium text-stone-500">Wishlist Item</span>
            </div>
          )}

          {/* Group Pill (Top Left) */}
          <div className="absolute top-3 left-3">
            <span className="bg-stone-900/80 backdrop-blur-md text-amber-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-amber-300/30 shadow-xs">
              {participant.groupName}
            </span>
          </div>

          {/* Surprise Badge (Top Right) */}
          {item.isSurprise && (
            <div className="absolute top-3 right-3 bg-amber-500 text-stone-950 text-[11px] font-extrabold px-2 py-0.5 rounded-full shadow-md flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Surprise
            </div>
          )}

          {/* Bottom image overlay with gradient */}
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-stone-900/60 to-transparent pointer-events-none" />

          {/* Participant Name & Status on Image */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
            <span className="font-bold text-sm tracking-wide drop-shadow-sm truncate pr-2">
              {participant.name}
            </span>
            <span className="text-[10px] font-semibold text-emerald-100 bg-emerald-950/70 px-2 py-0.5 rounded-md backdrop-blur-xs border border-emerald-400/20 shrink-0">
              Live Wishlist
            </span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-4 space-y-3">
          <div>
            {/* Gift Name */}
            <h3 className="font-bold text-stone-900 text-base line-clamp-2 leading-snug group-hover:text-[#991b1b] transition-colors">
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

      {/* Immediate Edit Button Shortcut (Feature 2) */}
      {onEditWishlist && (
        <div className="p-3 pt-0 border-t border-stone-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditWishlist(participant);
            }}
            className="w-full py-2.5 px-3 bg-[#FAF7F2] hover:bg-amber-100/70 text-stone-800 hover:text-amber-950 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-[#E7E0D5] hover:border-amber-300 cursor-pointer text-center shadow-2xs active:scale-[0.99]"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" />
            <span className="truncate">Are you {participant.name}? Edit your wishlist here</span>
          </button>
        </div>
      )}
    </div>
  );
};
