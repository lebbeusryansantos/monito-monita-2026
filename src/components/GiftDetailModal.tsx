'use client';

import React from 'react';
import { X, ExternalLink, AlertCircle, CheckCircle2, Store, Tag, Sparkles, Gift } from 'lucide-react';
import { Participant, WishlistItem } from '../types';

interface GiftDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  participant: Participant;
  item: WishlistItem;
  onEditWishlist?: (participant: Participant) => void;
}

export const GiftDetailModal: React.FC<GiftDetailModalProps> = ({
  isOpen,
  onClose,
  participant,
  item,
  onEditWishlist,
}) => {
  const [imageFailed, setImageFailed] = React.useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);

  if (!isOpen) return null;

  const hasExcess = item.excess > 0;

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
        <div className="relative bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-stone-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col my-auto">
          {/* Festive Header Strip */}
          <div className="bg-gradient-to-r from-[#0f4c3a] via-[#164e3f] to-[#0f4c3a] p-3.5 sm:p-4 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 truncate pr-2">
              <span className="bg-amber-400/20 text-amber-200 text-xs px-2.5 py-0.5 rounded-full border border-amber-400/30 font-semibold truncate shrink-0">
                {participant.groupName}
              </span>
              {item.isLate ? (
                <span className="bg-purple-900/60 text-purple-200 text-xs px-2.5 py-0.5 rounded-full border border-purple-400/40 font-semibold truncate shrink-0">
                  Submitted Late
                </span>
              ) : (
                <span className="text-emerald-100 text-xs truncate">Official 2026 Wishlist</span>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-full text-emerald-200 hover:text-white hover:bg-emerald-800/50 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
            {/* Participant Info */}
            <div>
              <div className="text-[11px] uppercase tracking-wider text-stone-500 font-bold">
                Requested by
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-0.5">
                {participant.name}
              </h2>
            </div>

            {/* Photo */}
            {item.imageUrl && !imageFailed ? (
              <div className="w-full h-48 sm:h-64 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 relative group cursor-pointer" onClick={() => setIsLightboxOpen(true)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.giftName}
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-200"
                />
                <div className="absolute inset-0 bg-stone-900/0 group-hover:bg-stone-900/20 transition-colors flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-stone-900/80 text-white text-xs font-semibold px-3 py-1.5 rounded-lg backdrop-blur-xs shadow-md">
                    Click to view full photo
                  </span>
                </div>
                {item.isSurprise && (
                  <div className="absolute top-3 right-3 bg-amber-500 text-stone-950 font-bold text-xs px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Surprise Request
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full h-28 sm:h-32 rounded-xl bg-stone-100 border border-dashed border-stone-300 flex flex-col items-center justify-center text-stone-400 gap-1.5">
                <Tag className="w-7 h-7 text-stone-300" />
                <span className="text-xs">No image provided for this item</span>
              </div>
            )}

          {/* Gift Title & Status */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
                {item.giftName}
              </h3>
              {(item.isEdited || item.isLate) && (
                <div className="flex items-center gap-1.5 shrink-0">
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
            </div>
            <p className="text-xs text-stone-400 font-medium">
              {participant.groupName} · Family wishlist
            </p>
            {item.specifications && (
              <p className="text-xs sm:text-sm text-stone-600 mt-1.5 bg-stone-50 p-2.5 rounded-lg border border-stone-200 leading-relaxed">
                <strong className="text-stone-800">Specs / Variation: </strong>
                {item.specifications}
              </p>
            )}
          </div>

          {/* Pricing & Excess Breakdown Box */}
          <div className="bg-[#FAF7F2] p-3.5 sm:p-4 rounded-xl border border-[#E7E0D5] space-y-2.5 sm:space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 uppercase tracking-wide">
              <span>Cost Breakdown</span>
              <span>₱500 Subsidized Cap</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm border-t border-b border-stone-200 py-2.5">
              <div>
                <span className="text-stone-500 text-xs block">Unit Price:</span>
                <span className="font-semibold text-stone-800">₱{item.unitPrice.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-stone-500 text-xs block">Quantity:</span>
                <span className="font-semibold text-stone-800">{item.quantity} pc{item.quantity > 1 ? 's' : ''}</span>
              </div>
              <div className="col-span-2 pt-1 flex justify-between items-baseline">
                <span className="text-stone-700 font-bold text-xs sm:text-sm">Total Estimated Cost:</span>
                <span className="text-base sm:text-lg font-extrabold text-stone-900">₱{item.totalCost.toLocaleString()}</span>
              </div>
            </div>

            {hasExcess ? (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 sm:p-3 text-amber-900 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-950">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Excess Amount: ₱{item.excess.toLocaleString()}</span>
                </div>
                <p className="text-amber-800 text-[11px] leading-relaxed">
                  The requestor (<strong>{participant.name}</strong>) will shoulder the <strong>₱{item.excess.toLocaleString()}</strong> difference on Revelation Day upon presentation of receipt.
                </p>
              </div>
            ) : (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-emerald-900 text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Fully covered within the ₱500 family gift allowance!</span>
              </div>
            )}
          </div>

          {/* Where to buy / Notes */}
          {(item.procurementSource || item.notes) && (
            <div className="space-y-3 text-sm">
              {item.procurementSource && (
                <div>
                  <span className="text-xs font-bold text-stone-700 uppercase tracking-wide block mb-1">
                    Where to buy / Store:
                  </span>
                  {item.procurementSource.startsWith('http') ? (
                    <a
                      href={item.procurementSource}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-rose-700 hover:text-rose-900 hover:underline font-medium text-xs break-all bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span>Open Product Link ({item.procurementSource})</span>
                    </a>
                  ) : (
                    <div className="flex items-center gap-2 text-stone-800 bg-stone-100 px-3 py-2 rounded-lg text-xs font-medium">
                      <Store className="w-4 h-4 text-stone-500 shrink-0" />
                      <span className="break-words">{item.procurementSource}</span>
                    </div>
                  )}
                </div>
              )}

              {item.notes && (
                <div>
                  <span className="text-xs font-bold text-stone-700 uppercase tracking-wide block mb-1">
                    Special Notes from Requestor:
                  </span>
                  <p className="text-xs text-stone-600 bg-stone-50 p-2.5 sm:p-3 rounded-lg border border-stone-200 italic leading-relaxed break-words">
                    &ldquo;{item.notes}&rdquo;
                  </p>
                </div>
              )}

              {/* Submission Timing & Audit Info */}
              <div className="pt-2 border-t border-stone-200/80 text-[11px] text-stone-500 space-y-1">
                <div>
                  <span>Submitted: </span>
                  <span className="font-medium text-stone-700">
                    {new Date(item.submittedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                  {item.isLate ? (
                    <span className="text-amber-700 font-semibold ml-1.5">(Submitted after deadline)</span>
                  ) : (
                    <span className="text-emerald-700 font-semibold ml-1.5">(On-time submission)</span>
                  )}
                </div>
                {item.isEdited && item.updatedAt && (
                  <div>
                    <span>Last edited: </span>
                    <span className="font-medium text-stone-700">
                      {new Date(item.updatedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                    {item.isLateEdit && (
                      <span className="text-amber-700 font-semibold ml-1.5">(Edited after deadline)</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-stone-50 px-4 sm:px-6 py-3 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
          {onEditWishlist ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditWishlist(participant);
              }}
              className="w-full sm:w-auto px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold rounded-xl transition-colors cursor-pointer text-center inline-flex items-center justify-center gap-1.5"
            >
              <Gift className="w-3.5 h-3.5 text-[#991b1b] shrink-0" />
              <span>Are you {participant.name}? Edit wishlist &rarr;</span>
            </button>
          ) : (
            <div />
          )}
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer text-center"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>

    {/* Full-size Image Lightbox Modal */}
    {isLightboxOpen && item.imageUrl && (
      <div
        className="fixed inset-0 z-60 bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => setIsLightboxOpen(false)}
      >
        <div
          className="relative max-w-3xl max-h-[90vh] bg-stone-900 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between p-3 bg-stone-900 text-white border-b border-stone-800">
            <span className="text-xs font-semibold truncate pr-4 text-stone-300">
              {item.giftName} — {participant.name}
            </span>
            <button
              onClick={() => setIsLightboxOpen(false)}
              className="p-1 rounded-full text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
              aria-label="Close photo preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-auto flex items-center justify-center p-2 bg-stone-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageUrl}
              alt={item.giftName}
              className="max-h-[80vh] max-w-full object-contain rounded-lg"
            />
          </div>
        </div>
      </div>
    )}
  </>
  );
};
