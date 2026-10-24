'use client';

import React from 'react';
import { Tag, Sparkles, Check, ChevronRight } from 'lucide-react';
import { Participant, WishlistItem } from '../types';

interface GiftCardProps {
  participant: Participant;
  item: WishlistItem;
  onClick: () => void;
}

export const GiftCard: React.FC<GiftCardProps> = ({ participant, item, onClick }) => {
  const hasExcess = item.excess > 0;

  return (
    <div
      onClick={onClick}
      className="group relative bg-white rounded-2xl border border-[#e8e2d8] shadow-xs hover:shadow-xl transition-all duration-200 overflow-hidden cursor-pointer flex flex-col hover:-translate-y-1 hover:border-amber-300"
    >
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

        {/* Participant Name on Image */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
          <span className="font-bold text-sm tracking-wide drop-shadow-sm">
            {participant.name}
          </span>
          <span className="text-[11px] font-medium text-emerald-200 bg-emerald-950/70 px-2 py-0.5 rounded-md backdrop-blur-xs">
            Live Wishlist
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          {/* Gift Name */}
          <h3 className="font-bold text-stone-900 text-base line-clamp-2 leading-snug group-hover:text-[#991b1b] transition-colors">
            {item.giftName}
          </h3>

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
              <span className="inline-block bg-amber-50 text-amber-800 text-[11px] font-bold px-2 py-1 rounded-md border border-amber-300">
                +₱{item.excess.toLocaleString()} excess
              </span>
              <span className="block text-[10px] text-amber-700 font-medium mt-0.5">
                shoulder by {participant.name}
              </span>
            </div>
          ) : (
            <div className="text-right">
              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 text-[11px] font-semibold px-2 py-1 rounded-md border border-emerald-200">
                <Check className="w-3 h-3 text-emerald-600" />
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
  );
};
