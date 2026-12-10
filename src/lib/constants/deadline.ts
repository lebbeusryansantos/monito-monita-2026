/**
 * Monito Monita 2026 - Central Submission Deadline Configuration
 *
 * Official Deadline:
 * Friday, December 11, 2026, at 11:59 PM Philippine Time (Asia/Manila, UTC+8).
 *
 * Centrally defined so all server-side late-submission checks, countdown timers,
 * navigation bars, Rulebook labels, Organizer Dashboard, and exports stay in sync.
 */

export const SUBMISSION_DEADLINE_ISO = '2026-12-11T23:59:59+08:00';
export const SUBMISSION_DEADLINE_LABEL = 'Friday, December 11, 2026, 11:59 PM PHT';
export const SUBMISSION_DEADLINE_SHORT_DATE = 'Dec 11, 2026';
export const SUBMISSION_DEADLINE_MONTH_DAY = 'Dec 11';
export const SUBMISSION_DEADLINE_PASSED_MESSAGE =
  'DEADLINE PASSED — LATE SUBMISSIONS STILL ACCEPTED';

export type SubmissionTiming = 'on_time' | 'late' | 'overdue' | 'waiting';

export type UrgencyLevel = 'normal' | 'approaching' | 'very_close' | 'overdue';

export interface DeadlineRemaining {
  isPassed: boolean;
  totalMs: number;
  days: number;
  /** Total remaining whole hours (can exceed 24 when >1 day remains), used for HOURS : MINUTES : SECONDS display. */
  totalHours: number;
  /** Remaining hours within the current day (0-23). */
  hours: number;
  minutes: number;
  seconds: number;
  /** Zero-padded HOURS:MINUTES:SECONDS string (e.g., "26:04:59" or "00:00:00" when passed). */
  formattedHms: string;
  urgency: UrgencyLevel;
  countdownDisplay: string;
}

/**
 * Returns Philippine Standard Time (PST / PHT, UTC+8) timestamp values.
 */
export function getManilaNow(date: Date = new Date()): Date {
  return date;
}

function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

/**
 * Calculates the dynamic remaining time between the given date and the official
 * Philippine Time deadline (`SUBMISSION_DEADLINE_ISO`).
 *
 * - Never returns negative values once the deadline is reached.
 * - Computes `totalHours` (all remaining hours), `minutes` (0-59), and `seconds` (0-59)
 *   for consistent `HOURS : MINUTES : SECONDS` display across all visitor time zones.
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
      totalHours: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedHms: '00:00:00',
      urgency: 'overdue',
      countdownDisplay: SUBMISSION_DEADLINE_PASSED_MESSAGE,
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const totalHours = Math.floor(totalSeconds / 3600);
  const hours = totalHours % 24;
  const days = Math.floor(totalHours / 24);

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

  const formattedHms = `${padTwo(totalHours)}:${padTwo(minutes)}:${padTwo(seconds)}`;

  return {
    isPassed: false,
    totalMs: diffMs,
    days,
    totalHours,
    hours,
    minutes,
    seconds,
    formattedHms,
    urgency,
    countdownDisplay: `${formattedHms} REMAINING`,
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
