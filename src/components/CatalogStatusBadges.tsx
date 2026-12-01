'use client';

import React from 'react';
import { Clock, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';
import { WishlistItem } from '../types';
import { DeadlineRemaining } from '../lib/constants/deadline';

/**
 * Consistent submission timing badge for submitted wishlists (On Time vs Late).
 * Uses the established amber Late styling so timing is immediately recognizable across views.
 */
export const SubmissionTimingBadge: React.FC<{ item: WishlistItem }> = ({ item }) => {
  if (item.isLate) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 whitespace-nowrap">
        <Clock className="w-2.5 h-2.5 text-amber-700 shrink-0" />
        <span>Late</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-700 shrink-0" />
      <span>On Time</span>
    </span>
  );
};

/**
 * Consistent participant-edit status badge (Original vs EDITED).
 * Relies solely on `item.isEdited` (dedicated participant edit tracking, never organizer notes).
 */
export const EditStatusBadge: React.FC<{ item: WishlistItem }> = ({ item }) => {
  if (item.isEdited) {
    return (
      <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
        EDITED
      </span>
    );
  }

  return (
    <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-50 text-stone-600 border border-stone-200 whitespace-nowrap">
      Original
    </span>
  );
};

/**
 * Compact unsubmitted status pill reflecting the progressive deadline urgency.
 */
export const UnsubmittedCompactBadge: React.FC<{ deadlineStatus: DeadlineRemaining }> = ({
  deadlineStatus,
}) => {
  if (deadlineStatus.isPassed) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-300 whitespace-nowrap">
        <AlertTriangle className="w-2.5 h-2.5 text-rose-700 shrink-0" />
        <span>Overdue</span>
      </span>
    );
  }

  if (deadlineStatus.urgency === 'very_close') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-900 border border-rose-200 whitespace-nowrap">
        <AlertCircle className="w-2.5 h-2.5 text-rose-700 shrink-0" />
        <span>Due Soon</span>
      </span>
    );
  }

  if (deadlineStatus.urgency === 'approaching') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
        <Clock className="w-2.5 h-2.5 text-amber-700 shrink-0" />
        <span>Waiting</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-yellow-50 text-yellow-900 border border-yellow-300 whitespace-nowrap">
      <Clock className="w-2.5 h-2.5 text-yellow-700 shrink-0" />
      <span>Awaiting</span>
    </span>
  );
};
