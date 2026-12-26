/**
 * Monito Monita 2026 — Permanent Read-Only Public Archive & Editing Closure Configuration
 *
 * The 2026 family Christmas gift exchange has concluded.
 * Monito Monita 2026 now operates permanently as a read-only public archive and exhibit:
 * - All participant-facing wishlist submissions, edits, image uploads, edit acknowledgments,
 *   and draft reads/saves/deletions are permanently rejected server-side.
 * - All existing 2026 wishlists, images, PDFs, public pages, and the Christmas 2026 Exhibit
 *   remain publicly viewable as a permanent family record.
 * - Authorized organizer authentication and private organizer tools remain intact.
 */

export const CHRISTMAS_EVENT_MODE_START_ISO = '2026-12-24T00:00:00+08:00';
export const CHRISTMAS_EVENT_MODE_END_ISO = '2026-12-26T00:00:00+08:00';
export const CHRISTMAS_EVENT_REOPEN_LABEL = 'December 26, 2026, 12:00 AM PHT';

export const ARCHIVE_MODE_TITLE = 'Monito Monita 2026 — Public Christmas Archive (Read-Only)';

export const ARCHIVE_MODE_MESSAGE =
  'Our 2026 family Christmas gift exchange has concluded. Wishlist submissions, edits, and drafts are permanently closed, while all 2026 wishlists, printable PDFs, and the Christmas 2026 Exhibit remain open to browse.';

export const CHRISTMAS_EVENT_MODE_TITLE =
  'Merry Christmas! Wishlist Editing Is Temporarily Closed';

export const CHRISTMAS_EVENT_MODE_MESSAGE =
  'Wishlist submissions and editing are temporarily closed for our Christmas gift exchange (December 24–25, 2026). All family wishlists and the Complete Wishlist PDF remain available to view, and normal editing will automatically reopen on December 26, 2026 at 12:00 AM PHT.';

export const WISHLIST_EDITING_CLOSED_TITLE = ARCHIVE_MODE_TITLE;

export const WISHLIST_EDITING_CLOSED_MESSAGE = ARCHIVE_MODE_MESSAGE;

export const WISHLIST_EDITING_CLOSING_SOON_NOTICE =
  'Monito Monita 2026 is now preserved as a read-only public archive.';

export type WishlistEditingMode = 'archive' | 'open' | 'christmas_event' | 'manual_closed';

export interface WishlistEditingState {
  isClosed: boolean;
  isArchiveMode: boolean;
  isChristmasEventMode: boolean;
  mode: WishlistEditingMode;
  reopensAtIso: string | null;
  title: string;
  message: string;
}

export interface EditingClosureEnv {
  WISHLIST_EDITING_CLOSED?: string;
  WISHLIST_EDITING_CLOSE_AT?: string;
  WISHLIST_EDITING_REOPEN_AT?: string;
}

/**
 * Returns false now that Monito Monita 2026 has transitioned permanently into Archive Mode.
 */
export function isChristmasEventModeActive(_now?: Date): boolean {
  void _now;
  return false;
}

/**
 * Resolves the authoritative server-side wishlist editing state.
 *
 * Monito Monita 2026 is permanently in read-only Archive Mode:
 * every participant-facing mutation (submit, edit, upload, acknowledge, draft read/write/delete)
 * is rejected server-side regardless of client state, URL params, or environment variables.
 */
export function getWishlistEditingState(
  _now?: Date,
  _env?: Record<string, string | undefined>
): WishlistEditingState {
  void _now;
  void _env;
  return {
    isClosed: true,
    isArchiveMode: true,
    isChristmasEventMode: false,
    mode: 'archive',
    reopensAtIso: null,
    title: ARCHIVE_MODE_TITLE,
    message: ARCHIVE_MODE_MESSAGE,
  };
}

/**
 * Convenience boolean check backed by `getWishlistEditingState`.
 */
export function isWishlistEditingClosed(
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): boolean {
  return getWishlistEditingState(now, env).isClosed;
}
