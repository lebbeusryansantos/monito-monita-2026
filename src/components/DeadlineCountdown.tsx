'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { Clock, AlertTriangle, Calendar } from 'lucide-react';
import {
  getDeadlineRemaining,
  DeadlineRemaining,
  SUBMISSION_DEADLINE_LABEL,
  SUBMISSION_DEADLINE_SHORT_DATE,
  SUBMISSION_DEADLINE_PASSED_MESSAGE,
} from '../lib/constants/deadline';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface DeadlineCountdownProps {
  variant?: 'banner' | 'card' | 'compact';
}

function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

interface TimerSegmentProps {
  value: string;
  label: string;
}

const TimerSegment: React.FC<TimerSegmentProps> = ({ value, label }) => (
  <div className="flex flex-col items-center">
    <div className="min-w-[3.4rem] sm:min-w-[4.25rem] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-emerald-950/75 border border-amber-300/35 shadow-inner text-center">
      <span className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white font-mono tabular-nums leading-none">
        {value}
      </span>
    </div>
    <span className="mt-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-amber-200/90">
      {label}
    </span>
  </div>
);

export const DeadlineCountdown: React.FC<DeadlineCountdownProps> = ({ variant = 'banner' }) => {
  const mounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);
  const [status, setStatus] = useState<DeadlineRemaining>(() => getDeadlineRemaining());

  useEffect(() => {
    const syncCountdown = () => {
      setStatus(getDeadlineRemaining());
    };

    syncCountdown();
    const interval = setInterval(syncCountdown, 1000);

    return () => clearInterval(interval);
  }, []);

  // Hydration-safe initial server/first-frame placeholder (avoids SSR/client clock mismatch and CLS)
  if (!mounted) {
    if (variant === 'compact') {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 text-xs font-bold">
          <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>Deadline: {SUBMISSION_DEADLINE_SHORT_DATE} · 11:59 PM PHT</span>
        </div>
      );
    }

    return (
      <div className="bg-white/10 backdrop-blur-md p-4 sm:p-5 rounded-xl sm:rounded-2xl border border-amber-300/30 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-widest font-extrabold text-amber-300">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Time Remaining to Submit</span>
          </div>
          <p className="text-xs sm:text-sm text-emerald-100 font-medium">
            Official Deadline: <strong className="text-white">{SUBMISSION_DEADLINE_LABEL}</strong>
          </p>
        </div>

        <div className="flex items-start gap-1.5 sm:gap-2.5 self-start md:self-auto" aria-hidden="true">
          <TimerSegment value="--" label="Hours" />
          <span className="text-2xl sm:text-3xl font-black text-amber-300/80 pt-1.5 sm:pt-2 leading-none">:</span>
          <TimerSegment value="--" label="Minutes" />
          <span className="text-2xl sm:text-3xl font-black text-amber-300/80 pt-1.5 sm:pt-2 leading-none">:</span>
          <TimerSegment value="--" label="Seconds" />
        </div>
      </div>
    );
  }

  // After Deadline State (never shows negative numbers; late submissions remain accepted)
  if (status.isPassed) {
    if (variant === 'compact') {
      return (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-950 border border-amber-300 text-xs font-bold"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>{SUBMISSION_DEADLINE_PASSED_MESSAGE}</span>
        </div>
      );
    }

    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full bg-gradient-to-r from-amber-950/90 via-rose-950/95 to-amber-950/90 text-amber-100 p-4 sm:p-5 rounded-xl sm:rounded-2xl border border-amber-400/45 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
            <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-widest font-extrabold text-amber-300 block">
              Official Deadline Reached ({SUBMISSION_DEADLINE_SHORT_DATE}, 11:59 PM PHT)
            </span>
            <p className="text-xs sm:text-sm font-black tracking-wide text-white">
              {SUBMISSION_DEADLINE_PASSED_MESSAGE}
            </p>
          </div>
        </div>
        <span className="self-start sm:self-auto text-[11px] font-bold bg-amber-400/20 text-amber-200 px-3 py-1 rounded-lg border border-amber-400/35 whitespace-nowrap">
          Marked as LATE
        </span>
      </div>
    );
  }

  const hoursStr = padTwo(status.totalHours);
  const minutesStr = padTwo(status.minutes);
  const secondsStr = padTwo(status.seconds);

  // Compact Variant (inside Wishlist Submission Form header)
  if (variant === 'compact') {
    return (
      <div
        role="timer"
        aria-live="off"
        aria-label={`Time remaining to submit: ${status.totalHours} hours, ${status.minutes} minutes, ${status.seconds} seconds until ${SUBMISSION_DEADLINE_LABEL}`}
        className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-950 border border-amber-300 text-xs font-bold"
      >
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span className="uppercase tracking-wider text-[10px] text-amber-800">Time Remaining:</span>
          <span className="font-mono tabular-nums font-black text-amber-950">
            {hoursStr}:{minutesStr}:{secondsStr}
          </span>
        </span>
        <span className="text-amber-300 hidden xs:inline">•</span>
        <span className="text-[11px] font-semibold text-amber-800">
          Deadline: {SUBMISSION_DEADLINE_SHORT_DATE}, 11:59 PM PHT
        </span>
      </div>
    );
  }

  // Prominent Hero Banner Variant (Homepage)
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`Time remaining to submit: ${status.totalHours} hours, ${status.minutes} minutes, ${status.seconds} seconds until ${SUBMISSION_DEADLINE_LABEL}`}
      className="bg-white/10 backdrop-blur-md p-4 sm:p-5 rounded-xl sm:rounded-2xl border border-amber-300/35 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg"
    >
      {/* Left: Label & Official Deadline Date */}
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-widest font-extrabold text-amber-300">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Time Remaining to Submit</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs sm:text-sm text-emerald-100">
          <Calendar className="w-3.5 h-3.5 text-amber-300/90 shrink-0" />
          <span>
            Official Deadline: <strong className="text-white">{SUBMISSION_DEADLINE_LABEL}</strong>
          </span>
        </div>
        <p className="text-[11px] text-emerald-200/85">
          Late submissions remain accepted after the deadline and are automatically marked LATE.
        </p>
      </div>

      {/* Right: Large, Readable HOURS : MINUTES : SECONDS Countdown */}
      <div className="flex items-start gap-1.5 sm:gap-2.5 self-start md:self-auto">
        <TimerSegment value={hoursStr} label="Hours" />
        <span
          aria-hidden="true"
          className="text-2xl sm:text-3xl md:text-4xl font-black text-amber-300/85 pt-1.5 sm:pt-2 leading-none select-none"
        >
          :
        </span>
        <TimerSegment value={minutesStr} label="Minutes" />
        <span
          aria-hidden="true"
          className="text-2xl sm:text-3xl md:text-4xl font-black text-amber-300/85 pt-1.5 sm:pt-2 leading-none select-none"
        >
          :
        </span>
        <TimerSegment value={secondsStr} label="Seconds" />
      </div>
    </div>
  );
};
