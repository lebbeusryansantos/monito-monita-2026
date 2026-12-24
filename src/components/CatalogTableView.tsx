'use client';

import React from 'react';
import { Sparkles, Eye, Edit3, Gift, ArrowRight } from 'lucide-react';
import { Participant, WishlistItem } from '../types';
import { DeadlineRemaining } from '../lib/constants/deadline';
import {
  SubmissionTimingBadge,
  EditStatusBadge,
  UnsubmittedCompactBadge,
} from './CatalogStatusBadges';

interface CatalogTableViewProps {
  participants: Participant[];
  deadlineStatus: DeadlineRemaining;
  onSelectWishlist: (participant: Participant, item: WishlistItem) => void;
  onEditOrSubmit?: (participant: Participant) => void;
}

export const CatalogTableView: React.FC<CatalogTableViewProps> = ({
  participants,
  deadlineStatus,
  onSelectWishlist,
  onEditOrSubmit,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-[#e8e2d8] shadow-xs overflow-hidden">
      {/* Mobile horizontal scroll affordance (confined to table container, never overflows page) */}
      <div className="md:hidden px-3.5 py-2 bg-[#FAF7F2] border-b border-[#e8e2d8] flex items-center justify-between text-[11px] font-semibold text-stone-600">
        <span>{participants.length} family member{participants.length === 1 ? '' : 's'} shown</span>
        <span className="inline-flex items-center gap-1 text-stone-500">
          <span>Scroll table</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>

      <div className="overflow-x-auto w-full">
        <table className="w-full min-w-[760px] text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#FAF7F2] text-stone-600 text-[11px] font-bold uppercase tracking-wider border-b border-[#e8e2d8]">
              <th scope="col" className="py-3 px-3.5 whitespace-nowrap">
                Recipient
              </th>
              <th scope="col" className="py-3 px-3.5 whitespace-nowrap">
                Family Group
              </th>
              <th scope="col" className="py-3 px-3.5">
                Gift Requested
              </th>
              <th scope="col" className="py-3 px-3.5 text-right whitespace-nowrap">
                Total Cost
              </th>
              <th scope="col" className="py-3 px-3.5 text-right whitespace-nowrap">
                Excess
              </th>
              <th scope="col" className="py-3 px-3.5 whitespace-nowrap">
                Submission Status
              </th>
              <th scope="col" className="py-3 px-3.5 whitespace-nowrap">
                Edit Status
              </th>
              <th scope="col" className="py-3 px-3.5 text-right whitespace-nowrap">
                Action
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-stone-100">
            {participants.map((p) => {
              const item = p.activeWishlist;

              // Case A: Submitted wishlist row
              if (item) {
                const hasExcess = item.excess > 0;
                return (
                  <tr
                    key={`${p.id}-${item.id}`}
                    onClick={() => onSelectWishlist(p, item)}
                    className="group hover:bg-amber-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-3.5 font-bold text-stone-900 whitespace-nowrap align-middle">
                      {p.name}
                    </td>

                    <td className="py-3 px-3.5 text-stone-600 whitespace-nowrap align-middle text-xs">
                      <span className="bg-stone-100 text-stone-700 font-semibold px-2 py-0.5 rounded-full border border-stone-200">
                        {p.groupName}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 align-middle max-w-[260px]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectWishlist(p, item);
                        }}
                        className="text-left font-semibold text-stone-900 group-hover:text-[#991b1b] hover:underline leading-snug break-words whitespace-normal cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] rounded-sm"
                      >
                        {item.giftName}
                      </button>
                      {item.isSurprise && (
                        <span className="inline-flex items-center gap-0.5 ml-1.5 align-middle bg-amber-100 text-amber-950 text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-amber-300">
                          <Sparkles className="w-2.5 h-2.5 text-amber-700" />
                          <span>Surprise</span>
                        </span>
                      )}
                      {item.specifications && (
                        <p className="text-[11px] text-stone-500 line-clamp-1 mt-0.5 break-words">
                          {item.specifications}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-right font-bold text-stone-900 whitespace-nowrap align-middle tabular-nums">
                      <div>₱{item.totalCost.toLocaleString()}</div>
                      {item.quantity > 1 && (
                        <div className="text-[10px] font-normal text-stone-400">
                          ₱{item.unitPrice.toLocaleString()} × {item.quantity}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-right whitespace-nowrap align-middle tabular-nums">
                      {hasExcess ? (
                        <span className="inline-block bg-amber-50 text-amber-900 text-[11px] font-bold px-2 py-0.5 rounded-md border border-amber-300">
                          +₱{item.excess.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-semibold text-xs">₱0</span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap align-middle">
                      <SubmissionTimingBadge item={item} />
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap align-middle">
                      <EditStatusBadge item={item} />
                    </td>

                    <td className="py-3 px-3.5 text-right whitespace-nowrap align-middle">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectWishlist(p, item);
                          }}
                          aria-label={`View gift details for ${p.name}`}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-[#0f4c3a] text-stone-700 hover:text-white text-xs font-semibold transition-colors cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0 pointer-events-none" aria-hidden="true" />
                          <span className="pointer-events-none">View</span>
                        </button>
                        {onEditOrSubmit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditOrSubmit(p);
                            }}
                            aria-label={`Edit wishlist for ${p.name}`}
                            title={`Edit wishlist for ${p.name}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-amber-100 text-stone-700 hover:text-amber-950 border border-[#E7E0D5] hover:border-amber-300 transition-colors cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#0f4c3a] pointer-events-none" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }

              // Case B: Unsubmitted participant row (never shown as having a gift, never invents values)
              return (
                <tr key={p.id} className="bg-stone-50/50 hover:bg-stone-50 transition-colors">
                  <td className="py-3 px-3.5 font-bold text-stone-800 whitespace-nowrap align-middle">
                    {p.name}
                  </td>

                  <td className="py-3 px-3.5 text-stone-600 whitespace-nowrap align-middle text-xs">
                    <span className="bg-stone-100 text-stone-600 font-semibold px-2 py-0.5 rounded-full border border-stone-200">
                      {p.groupName}
                    </span>
                  </td>

                  <td className="py-3 px-3.5 text-stone-400 italic align-middle text-xs">
                    Not submitted yet
                  </td>

                  <td className="py-3 px-3.5 text-right text-stone-400 whitespace-nowrap align-middle">
                    —
                  </td>

                  <td className="py-3 px-3.5 text-right text-stone-400 whitespace-nowrap align-middle">
                    —
                  </td>

                  <td className="py-3 px-3.5 whitespace-nowrap align-middle">
                    <UnsubmittedCompactBadge deadlineStatus={deadlineStatus} />
                  </td>

                  <td className="py-3 px-3.5 text-stone-400 whitespace-nowrap align-middle">
                    —
                  </td>

                  <td className="py-3 px-3.5 text-right whitespace-nowrap align-middle">
                    {onEditOrSubmit ? (
                      <button
                        type="button"
                        onClick={() => onEditOrSubmit(p)}
                        aria-label={`Submit wishlist for ${p.name}`}
                        className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-amber-100/80 text-stone-800 hover:text-amber-950 border border-[#E7E0D5] hover:border-amber-300 text-xs font-semibold transition-colors cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]"
                      >
                        <Gift className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0 pointer-events-none" aria-hidden="true" />
                        <span className="pointer-events-none">Submit</span>
                      </button>
                    ) : (
                      <span className="text-stone-400 text-xs">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
