import type { Participant } from '../../types';

export type FamilyActivityAction = 'submitted' | 'edited';

/**
 * Strictly sanitized public activity event.
 * Never contains gift names, prices, descriptions, organizer notes, drafts, emails, or DB IDs.
 */
export interface FamilyActivityEvent {
  id: string;
  participantName: string;
  action: FamilyActivityAction;
  occurredAt: string;
}

export interface ActivitySourceRow {
  participantKey: string;
  participantName: string;
  submittedAt: string | null | undefined;
  participantEditedAt?: string | null;
  updatedAt?: string | null;
  hasParticipantEditedCol?: boolean;
}

export const DEFAULT_ACTIVITY_LIMIT = 5;

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function slugifyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Resolves a single sanitized public activity event from minimal wishlist timestamp metadata.
 * - Uses `participant_edited_at` when present so organizer-only edits never produce activity.
 * - Returns null for unsubmitted / invalid records.
 */
function buildActivityFromRow(row: ActivitySourceRow): {
  key: string;
  event: FamilyActivityEvent;
  timestampMs: number;
} | null {
  const name = row.participantName?.trim();
  const submittedMs = parseTimestampMs(row.submittedAt);
  if (!name || submittedMs === null || !row.submittedAt) {
    return null;
  }

  let isEdited = false;
  let effectiveIso = row.submittedAt;
  let effectiveMs = submittedMs;

  if (row.hasParticipantEditedCol) {
    const editedMs = parseTimestampMs(row.participantEditedAt);
    if (editedMs !== null && row.participantEditedAt) {
      isEdited = true;
      effectiveIso = row.participantEditedAt;
      effectiveMs = editedMs;
    }
  } else {
    const updatedMs = parseTimestampMs(row.updatedAt);
    if (updatedMs !== null && row.updatedAt && updatedMs - submittedMs > 1000) {
      isEdited = true;
      effectiveIso = row.updatedAt;
      effectiveMs = updatedMs;
    }
  }

  const action: FamilyActivityAction = isEdited ? 'edited' : 'submitted';
  const id = `${slugifyName(name)}:${action}:${effectiveMs}`;

  return {
    key: row.participantKey || slugifyName(name),
    event: {
      id,
      participantName: name,
      action,
      occurredAt: effectiveIso,
    },
    timestampMs: effectiveMs,
  };
}

/**
 * Derives the latest public family activity events from minimal database rows.
 * Deduplicates per participant (keeping their newest activity), orders newest-first,
 * tie-breaks deterministically by participant name, and caps at `limit` (default 5).
 */
export function deriveFamilyActivityFromRows(
  rows: readonly ActivitySourceRow[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): FamilyActivityEvent[] {
  const latestByParticipant = new Map<
    string,
    { event: FamilyActivityEvent; timestampMs: number }
  >();

  for (const row of rows) {
    const built = buildActivityFromRow(row);
    if (!built) continue;

    const existing = latestByParticipant.get(built.key);
    if (!existing || built.timestampMs > existing.timestampMs) {
      latestByParticipant.set(built.key, {
        event: built.event,
        timestampMs: built.timestampMs,
      });
    }
  }

  return Array.from(latestByParticipant.values())
    .sort((a, b) => {
      if (b.timestampMs !== a.timestampMs) {
        return b.timestampMs - a.timestampMs;
      }
      return a.event.participantName.localeCompare(b.event.participantName, 'en', {
        sensitivity: 'base',
      });
    })
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.event);
}

/**
 * Derives the latest public family activity events from loaded Participant records.
 * Strictly ignores unsubmitted participants, drafts, gift details, prices, and private notes.
 */
export function deriveFamilyActivityFromParticipants(
  participants: readonly Participant[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): FamilyActivityEvent[] {
  const rows: ActivitySourceRow[] = [];

  for (const participant of participants) {
    const wishlist = participant.activeWishlist;
    if (!wishlist || wishlist.status !== 'approved' || !wishlist.submittedAt) {
      continue;
    }

    const hasExplicitEditedFlag = Boolean(wishlist.isEdited);
    const editedTimestamp = hasExplicitEditedFlag
      ? wishlist.versionEditedAt || wishlist.updatedAt || wishlist.submittedAt
      : null;

    rows.push({
      participantKey: participant.id,
      participantName: participant.name,
      submittedAt: wishlist.submittedAt,
      participantEditedAt: editedTimestamp,
      updatedAt: wishlist.updatedAt,
      hasParticipantEditedCol: true,
    });
  }

  return deriveFamilyActivityFromRows(rows, limit);
}

/**
 * Merges two activity lists (e.g. initial/local state + live polled response),
 * deduplicating by participant name (keeping newest event) and event ID.
 */
export function mergeFamilyActivityEvents(
  primary: readonly FamilyActivityEvent[],
  secondary: readonly FamilyActivityEvent[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): FamilyActivityEvent[] {
  const byName = new Map<string, { event: FamilyActivityEvent; ms: number }>();

  for (const evt of [...primary, ...secondary]) {
    const name = evt.participantName?.trim();
    const ms = parseTimestampMs(evt.occurredAt);
    if (!name || ms === null) continue;
    const key = slugifyName(name);
    const existing = byName.get(key);
    if (!existing || ms > existing.ms) {
      byName.set(key, {
        event: {
          id: `${key}:${evt.action}:${ms}`,
          participantName: name,
          action: evt.action === 'edited' ? 'edited' : 'submitted',
          occurredAt: evt.occurredAt,
        },
        ms,
      });
    }
  }

  return Array.from(byName.values())
    .sort((a, b) => {
      if (b.ms !== a.ms) return b.ms - a.ms;
      return a.event.participantName.localeCompare(b.event.participantName, 'en', {
        sensitivity: 'base',
      });
    })
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.event);
}

/**
 * Formats an ISO timestamp in Philippine Time (Asia/Manila), e.g.:
 * "December 14, 2026 · 3:42 PM"
 */
export function formatActivityPhilippineDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  const datePart = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${datePart} · ${timePart}`;
}

/**
 * Computes a friendly relative time string ("Just now", "5 minutes ago", "1 hour ago", etc.).
 */
export function formatRelativeActivityTime(iso: string, nowMs: number = Date.now()): string {
  const ms = parseTimestampMs(iso);
  if (ms === null) return '';

  const diffSeconds = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes === 1) return '1 minute ago';
  if (diffMinutes < 60) return `${diffMinutes} minutes ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours === 1) return '1 hour ago';
  if (diffHours < 24) return `${diffHours} hours ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;

  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ms));
}

export function getActivityActionDescription(action: FamilyActivityAction): string {
  return action === 'edited' ? 'updated a wishlist' : 'submitted a wishlist';
}
