/**
 * Monito Monita 2026 - Central Submission Deadline Configuration
 *
 * Official Deadline:
 * Sunday, December 13, 2026, at 11:59 PM Philippine Time (Asia/Manila, UTC+8).
 *
 * Centrally defined so it can easily be modified for future years without
 * scattering hardcoded dates across multiple components.
 */

export const SUBMISSION_DEADLINE_ISO = '2026-12-13T23:59:59+08:00';
export const SUBMISSION_DEADLINE_LABEL = 'Sunday, December 13, 2026, 11:59 PM PHT';
export const SUBMISSION_DEADLINE_SHORT_DATE = 'Dec 13, 2026';
export const SUBMISSION_DEADLINE_MONTH_DAY = 'Dec 13';

export type SubmissionTiming = 'on_time' | 'late' | 'overdue' | 'waiting';

export type UrgencyLevel = 'normal' | 'approaching' | 'very_close' | 'overdue';

export interface DeadlineRemaining {
  isPassed: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  urgency: UrgencyLevel;
  countdownDisplay: string;
}

/**
 * Returns Philippine Standard Time (PST / PHT, UTC+8) timestamp values.
 */
export function getManilaNow(date: Date = new Date()): Date {
  return date;
}

/**
 * Calculates the dynamic remaining time between the given date and the deadline.
 * Handles countdown formatting and post-deadline transition.
 */
export function getDeadlineRemaining(now: Date = new Date()): DeadlineRemaining {
  const deadlineMs = new Date(SUBMISSION_DEADLINE_ISO).getTime();
  const nowMs = now.getTime();
  const diffMs = deadlineMs - nowMs;

  if (diffMs <= 0) {
    return {
      isPassed: true,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      urgency: 'overdue',
      countdownDisplay: 'Submission deadline has passed. Late submissions are still accepted.',
    };
  }

  const seconds = Math.floor((diffMs / 1000) % 60);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Determine urgency progression:
  // - > 7 days: normal (Yellow)
  // - 3 to 7 days: approaching (Amber/Orange)
  // - <= 2 days (< 48 hrs): very close (Red)
  let urgency: UrgencyLevel = 'normal';
  if (days <= 2) {
    urgency = 'very_close';
  } else if (days <= 7) {
    urgency = 'approaching';
  }

  // Format countdown string
  let countdownDisplay: string;
  if (days > 1) {
    countdownDisplay = `${days} DAYS BEFORE DEADLINE`;
  } else if (days === 1) {
    countdownDisplay = `1 DAY, ${hours} ${hours === 1 ? 'HOUR' : 'HOURS'} BEFORE DEADLINE`;
  } else if (hours > 0) {
    countdownDisplay = `${hours} ${hours === 1 ? 'HOUR' : 'HOURS'}, ${minutes} ${minutes === 1 ? 'MIN' : 'MINS'} BEFORE DEADLINE`;
  } else {
    countdownDisplay = `${minutes} ${minutes === 1 ? 'MIN' : 'MINS'}, ${seconds} ${seconds === 1 ? 'SEC' : 'SECS'} BEFORE DEADLINE`;
  }

  return {
    isPassed: false,
    totalMs: diffMs,
    days,
    hours,
    minutes,
    seconds,
    urgency,
    countdownDisplay,
  };
}

/**
 * Checks whether a given submission ISO timestamp was submitted after the deadline.
 */
export function isSubmissionLate(submittedAtIso?: string | null): boolean {
  if (!submittedAtIso) return false;
  const deadlineMs = new Date(SUBMISSION_DEADLINE_ISO).getTime();
  const submittedMs = new Date(submittedAtIso).getTime();
  return submittedMs > deadlineMs;
}

/**
 * Resolves the timing status for a participant:
 * - 'on_time': Submitted on or before the deadline
 * - 'late': Submitted after the deadline
 * - 'overdue': Not yet submitted and deadline has passed
 * - 'waiting': Not yet submitted and deadline has not passed
 */
export function getParticipantSubmissionTiming(
  hasWishlist: boolean,
  submittedAtIso?: string | null,
  now: Date = new Date()
): SubmissionTiming {
  if (hasWishlist) {
    return isSubmissionLate(submittedAtIso) ? 'late' : 'on_time';
  }
  const isPassed = now.getTime() > new Date(SUBMISSION_DEADLINE_ISO).getTime();
  return isPassed ? 'overdue' : 'waiting';
}

/**
 * Formats an ISO timestamp consistently in Philippine Time (Asia/Manila, UTC+8).
 * Returns '—' when null, undefined, or invalid.
 */
export function formatPhilippineTimestamp(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';

  return (
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(parsed) + ' PHT'
  );
}
