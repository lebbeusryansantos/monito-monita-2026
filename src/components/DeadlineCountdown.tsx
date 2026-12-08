'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { Clock, AlertTriangle, Sparkles } from 'lucide-react';
import { getDeadlineRemaining, DeadlineRemaining } from '../lib/constants/deadline';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface DeadlineCountdownProps {
  variant?: 'banner' | 'card' | 'compact';
}

export const DeadlineCountdown: React.FC<DeadlineCountdownProps> = ({ variant = 'banner' }) => {
  const mounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);
  const [status, setStatus] = useState<DeadlineRemaining>(() => getDeadlineRemaining());

  useEffect(() => {
    const interval = setInterval(() => {
      setStatus(getDeadlineRemaining());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  if (!mounted) {
    // Initial server render placeholder with neutral text
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 text-amber-200 text-xs font-bold border border-amber-400/30">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>DECEMBER 13 DEADLINE</span>
      </div>
    );
  }

  // After Deadline State
  if (status.isPassed) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full bg-gradient-to-r from-amber-900/90 via-rose-950 to-amber-900/90 text-amber-100 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-amber-500/40 shadow-md flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-extrabold text-amber-300 block">
              Official Deadline Reached
            </span>
            <p className="text-xs sm:text-sm font-bold text-white">
              Submission deadline has passed. Late submissions are still accepted.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold bg-amber-400/20 text-amber-200 px-2.5 py-1 rounded-lg border border-amber-400/30">
          Late Submissions Accepted
        </span>
      </div>
    );
  }

  // Compact Variant (e.g. inside form header)
  if (variant === 'compact') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 text-xs font-bold">
        <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span>{status.countdownDisplay}</span>
      </div>
    );
  }

  // Prominent Hero Banner Variant
  return (
    <div
      role="timer"
      aria-live="polite"
      className="bg-white/10 backdrop-blur-md p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-amber-300/30 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg"
    >
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
          <Clock className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse" />
        </div>
        <div>
          <span className="text-[10px] sm:text-[11px] uppercase tracking-widest font-extrabold text-amber-300 block">
            Wishlist Submission Countdown
          </span>
          <div className="text-sm sm:text-base font-black tracking-wide text-white font-mono">
            {status.countdownDisplay}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] sm:text-xs text-emerald-100 self-end sm:self-auto bg-black/20 px-3 py-1.5 rounded-lg border border-white/10">
        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>Deadline: Dec 13, 2026 at 11:59 PM PHT</span>
      </div>
    </div>
  );
};
