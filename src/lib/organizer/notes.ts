export const ORGANIZER_NOTE_MAX_LENGTH = 500;

export type OrganizerNoteValidationResult =
  | { valid: true; normalizedNote: string | null }
  | { valid: false; message: string };

/**
 * Validates and normalizes an organizer note payload.
 * - `null` or `undefined` clears the note (`normalizedNote: null`).
 * - Whitespace-only strings normalize to `null` (when clearing is allowed) or fail validation
 *   when `requireNonEmpty` is true (e.g., submitting a brand new note in the modal).
 * - Notes longer than 500 trimmed characters are rejected.
 */
export function validateOrganizerNoteInput(
  rawNote: unknown,
  options?: { requireNonEmpty?: boolean }
): OrganizerNoteValidationResult {
  if (rawNote === null || rawNote === undefined) {
    if (options?.requireNonEmpty) {
      return { valid: false, message: 'Please enter a note before saving.' };
    }
    return { valid: true, normalizedNote: null };
  }

  if (typeof rawNote !== 'string') {
    return { valid: false, message: 'Organizer note must be text.' };
  }

  const trimmed = rawNote.trim();
  if (trimmed.length === 0) {
    if (options?.requireNonEmpty) {
      return { valid: false, message: 'Please enter a note before saving.' };
    }
    return { valid: true, normalizedNote: null };
  }

  if (trimmed.length > ORGANIZER_NOTE_MAX_LENGTH) {
    return {
      valid: false,
      message: `Organizer note must be ${ORGANIZER_NOTE_MAX_LENGTH} characters or less.`,
    };
  }

  return { valid: true, normalizedNote: trimmed };
}

/**
 * Resolves the authoritative organizer note for a participant.
 * Prefers the dedicated `public.organizer_notes` row whenever present (even when `null`,
 * indicating an explicit clear so stale legacy `wishlists.organizer_note` values never resurface).
 * Falls back to `wishlists.organizer_note` only when no row exists in `organizer_notes`
 * (e.g., before migration backfill or while running in fallback mode).
 */
export function resolveOrganizerNote(
  hasDedicatedRow: boolean,
  dedicatedNote: string | null | undefined,
  legacyWishlistNote: string | null | undefined
): string | undefined {
  if (hasDedicatedRow) {
    const trimmed = typeof dedicatedNote === 'string' ? dedicatedNote.trim() : '';
    return trimmed.length > 0 ? trimmed : undefined;
  }

  const fallback = typeof legacyWishlistNote === 'string' ? legacyWishlistNote.trim() : '';
  return fallback.length > 0 ? fallback : undefined;
}
