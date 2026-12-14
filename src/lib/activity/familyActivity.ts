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
  /** Optional authoritative edit count (>= 1) when reliable edit history is available. */
  editNumber?: number;
}

export interface ActivitySourceRow {
  participantKey: string;
  participantName: string;
  submittedAt: string | null | undefined;
  participantEditedAt?: string | null;
  updatedAt?: string | null;
  hasParticipantEditedCol?: boolean;
}

export interface PersistedActivityRow {
  participant_name: string;
  action: string;
  occurred_at: string;
  edit_number?: number | null;
}

export const DEFAULT_ACTIVITY_LIMIT = 5;
export const FAMILY_ACTIVITY_CHANNEL_NAME = 'monito-monita-family-activity';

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

export function buildActivityEventId(
  participantName: string,
  action: FamilyActivityAction,
  occurredAt: string
): string | null {
  const name = participantName?.trim();
  const ms = parseTimestampMs(occurredAt);
  if (!name || ms === null) return null;
  return `${slugifyName(name)}:${action}:${ms}`;
}

/**
 * Creates a strictly sanitized FamilyActivityEvent from confirmed server data.
 */
export function createSanitizedActivityEvent(params: {
  participantName: string;
  action: FamilyActivityAction;
  occurredAt: string;
  editNumber?: number | null;
}): FamilyActivityEvent | null {
  const name = params.participantName?.trim();
  const id = buildActivityEventId(name, params.action, params.occurredAt);
  if (!name || !id) return null;

  const event: FamilyActivityEvent = {
    id,
    participantName: name,
    action: params.action === 'edited' ? 'edited' : 'submitted',
    occurredAt: params.occurredAt,
  };

  if (
    event.action === 'edited' &&
    typeof params.editNumber === 'number' &&
    Number.isInteger(params.editNumber) &&
    params.editNumber >= 1
  ) {
    event.editNumber = params.editNumber;
  }

  return event;
}

/**
 * Projects persisted rows from `public.family_activity_events` into sanitized events.
 * Preserves EVERY successful submission and EVERY repeated edit as its own distinct event.
 */
export function normalizePersistedActivityRows(
  rows: readonly PersistedActivityRow[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): FamilyActivityEvent[] {
  const byEventId = new Map<string, { event: FamilyActivityEvent; ms: number }>();

  for (const row of rows) {
    if (row.action !== 'submitted' && row.action !== 'edited') continue;
    const ms = parseTimestampMs(row.occurred_at);
    if (ms === null) continue;

    const event = createSanitizedActivityEvent({
      participantName: row.participant_name,
      action: row.action,
      occurredAt: row.occurred_at,
      editNumber: row.edit_number,
    });
    if (!event) continue;

    const existing = byEventId.get(event.id);
    if (!existing || (event.editNumber && !existing.event.editNumber)) {
      byEventId.set(event.id, { event, ms });
    }
  }

  return Array.from(byEventId.values())
    .sort((a, b) => {
      if (b.ms !== a.ms) return b.ms - a.ms;
      const nameCmp = a.event.participantName.localeCompare(b.event.participantName, 'en', {
        sensitivity: 'base',
      });
      if (nameCmp !== 0) return nameCmp;
      return (b.event.editNumber ?? 0) - (a.event.editNumber ?? 0);
    })
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.event);
}

/**
 * Fallback derivation from `public_catalog_view` + `wishlists` timestamps when
 * `family_activity_events` migration has not yet been applied.
 *
 * IMPORTANT: Emits BOTH the original submission event AND the participant-edit event
 * as separate events (never collapsing a participant's submission and edit into one).
 * Omits `editNumber` in fallback mode since multi-edit history is not stored in `wishlists`.
 */
export function deriveFamilyActivityFromRows(
  rows: readonly ActivitySourceRow[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): FamilyActivityEvent[] {
  const byEventId = new Map<string, { event: FamilyActivityEvent; ms: number }>();

  for (const row of rows) {
    const name = row.participantName?.trim();
    const submittedMs = parseTimestampMs(row.submittedAt);
    if (!name || submittedMs === null || !row.submittedAt) continue;

    // 1. Original submission event
    const subEvent = createSanitizedActivityEvent({
      participantName: name,
      action: 'submitted',
      occurredAt: row.submittedAt,
    });
    if (subEvent) {
      byEventId.set(subEvent.id, { event: subEvent, ms: submittedMs });
    }

    // 2. Confirmed participant edit event (immune to organizer notes when participant_edited_at exists)
    let editIso: string | null = null;
    let editMs: number | null = null;

    if (row.hasParticipantEditedCol) {
      const parsedEditMs = parseTimestampMs(row.participantEditedAt);
      if (parsedEditMs !== null && row.participantEditedAt) {
        editIso = row.participantEditedAt;
        editMs = parsedEditMs;
      }
    } else {
      const parsedUpdatedMs = parseTimestampMs(row.updatedAt);
      if (parsedUpdatedMs !== null && row.updatedAt && parsedUpdatedMs - submittedMs > 1000) {
        editIso = row.updatedAt;
        editMs = parsedUpdatedMs;
      }
    }

    if (editIso && editMs !== null) {
      const editEvent = createSanitizedActivityEvent({
        participantName: name,
        action: 'edited',
        occurredAt: editIso,
      });
      if (editEvent) {
        byEventId.set(editEvent.id, { event: editEvent, ms: editMs });
      }
    }
  }

  return Array.from(byEventId.values())
    .sort((a, b) => {
      if (b.ms !== a.ms) return b.ms - a.ms;
      if (a.event.action !== b.event.action) {
        return a.event.action === 'edited' ? -1 : 1;
      }
      return a.event.participantName.localeCompare(b.event.participantName, 'en', {
        sensitivity: 'base',
      });
    })
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.event);
}

/**
 * Derives public family activity events from loaded Participant records.
 * Strictly ignores unsubmitted participants, drafts, rejected/failed entries, gift details, and private notes.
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
 * Merges activity event lists (e.g., SSR initial events + same-session confirmed events + live polled events).
 *
 * IMPORTANT: Deduplicates STRICTLY by exact event key (`name:action:timestampMs`), NEVER by participant name,
 * so repeated edits by the same participant (e.g., Almer's 1st edit and 2nd edit) remain separate entries!
 */
export function mergeFamilyActivityEvents(
  primary: readonly FamilyActivityEvent[],
  secondary: readonly FamilyActivityEvent[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): FamilyActivityEvent[] {
  const byEventId = new Map<string, { event: FamilyActivityEvent; ms: number }>();

  for (const evt of [...primary, ...secondary]) {
    const ms = parseTimestampMs(evt.occurredAt);
    if (ms === null) continue;
    const sanitized = createSanitizedActivityEvent({
      participantName: evt.participantName,
      action: evt.action,
      occurredAt: evt.occurredAt,
      editNumber: evt.editNumber,
    });
    if (!sanitized) continue;

    const existing = byEventId.get(sanitized.id);
    if (!existing || (sanitized.editNumber && !existing.event.editNumber)) {
      byEventId.set(sanitized.id, { event: sanitized, ms });
    }
  }

  return Array.from(byEventId.values())
    .sort((a, b) => {
      if (b.ms !== a.ms) return b.ms - a.ms;
      if (a.event.action !== b.event.action) {
        return a.event.action === 'edited' ? -1 : 1;
      }
      const nameCmp = a.event.participantName.localeCompare(b.event.participantName, 'en', {
        sensitivity: 'base',
      });
      if (nameCmp !== 0) return nameCmp;
      return (b.event.editNumber ?? 0) - (a.event.editNumber ?? 0);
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
  return action === 'edited' ? 'edited a wishlist' : 'submitted a wishlist';
}

export function formatEditCountBadge(editNumber?: number): string | null {
  if (typeof editNumber !== 'number' || !Number.isInteger(editNumber) || editNumber < 1) {
    return null;
  }
  return `Edit #${editNumber}`;
}
