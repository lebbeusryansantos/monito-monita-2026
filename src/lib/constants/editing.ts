/**
 * Monito Monita 2026 — Central Wishlist Editing Closure & Christmas Event Mode Configuration
 *
 * Temporary Christmas Event Mode (December 24–25, 2026):
 * - Active Window: 2026-12-24T00:00:00+08:00 through 2026-12-25T23:59:59.999+08:00
 * - Automatic Reopening: 2026-12-26T00:00:00+08:00 (December 26, 2026, 12:00 AM Asia/Manila)
 *
 * From December 26, 2026 onward:
 * - Normal wishlist submission, editing, draft autosave/recovery, image uploads, and the
 *   main menu homepage are OPEN and fully available, preserving the complete application experience.
 * - Older pre-Christmas overrides (`WISHLIST_EDITING_CLOSED=true` or pre-Dec-26
 *   `WISHLIST_EDITING_CLOSE_AT`) cannot accidentally keep editing locked after Dec 26 12:00 AM PHT.
 */

export const CHRISTMAS_EVENT_MODE_START_ISO = '2026-12-24T00:00:00+08:00';
export const CHRISTMAS_EVENT_MODE_END_ISO = '2026-12-26T00:00:00+08:00';
export const CHRISTMAS_EVENT_REOPEN_LABEL = 'December 26, 2026, 12:00 AM PHT';

export const ARCHIVE_MODE_TITLE = 'Wishlist Editing Has Closed';

export const ARCHIVE_MODE_MESSAGE =
  'Wishlist editing has closed for Monito Monita 2026. You can still browse all wishlists, download the PDFs, and view the Christmas 2026 Exhibit.';

export const CHRISTMAS_EVENT_MODE_TITLE =
  'Merry Christmas! Wishlist Editing Is Temporarily Closed';

export const CHRISTMAS_EVENT_MODE_MESSAGE =
  'Wishlist submissions and editing are temporarily closed for our Christmas gift exchange (December 24–25, 2026). All family wishlists and the Complete Wishlist PDF remain available to view, and normal editing will automatically reopen on December 26, 2026 at 12:00 AM PHT.';

export const WISHLIST_EDITING_CLOSED_TITLE = 'Wishlist Editing Has Closed';

export const WISHLIST_EDITING_CLOSED_MESSAGE =
  'Wishlist editing has now closed for Monito Monita 2026 so family members can shop with confidence. You can still browse all wishlists and download the complete PDF list.';

export const WISHLIST_EDITING_CLOSING_SOON_NOTICE =
  'Editing access will also be closing soon.';

export type WishlistEditingMode = 'open' | 'christmas_event' | 'manual_closed' | 'archive';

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

const CHRISTMAS_START_MS = Date.parse(CHRISTMAS_EVENT_MODE_START_ISO);
const CHRISTMAS_END_MS = Date.parse(CHRISTMAS_EVENT_MODE_END_ISO);

/**
 * Returns true strictly during the scheduled Christmas Event Mode window:
 * [2026-12-24T00:00:00+08:00, 2026-12-26T00:00:00+08:00).
 */
export function isChristmasEventModeActive(now: Date = new Date()): boolean {
  const nowMs = now.getTime();
  return nowMs >= CHRISTMAS_START_MS && nowMs < CHRISTMAS_END_MS;
}

/**
 * Resolves the authoritative server-side wishlist editing state.
 *
 * Precedence rules:
 * 1. During [Dec 24 12:00 AM PHT, Dec 26 12:00 AM PHT): Temporary Christmas Event Mode is ACTIVE.
 * 2. At or after Dec 26, 2026 12:00 AM PHT:
 *    - Wishlist submission, editing, draft saving, and recovery are OPEN by default.
 *    - Legacy `WISHLIST_EDITING_CLOSED=true` or pre-Dec-26 `WISHLIST_EDITING_CLOSE_AT` env vars
 *      are ignored so an older pre-Christmas override can never lock the application.
 *    - Only an explicitly scheduled post-Dec-26 `WISHLIST_EDITING_CLOSE_AT` (>= Dec 26 12:00 AM PHT)
 *      (and before any `WISHLIST_EDITING_REOPEN_AT`) can close editing again in the future.
 * 3. Before Dec 24, 2026 12:00 AM PHT:
 *    - Honors explicit `WISHLIST_EDITING_CLOSED` or `WISHLIST_EDITING_CLOSE_AT` (unless past reopen).
 */
export function getWishlistEditingState(
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): WishlistEditingState {
  const nowMs = now.getTime();

  // 1. Scheduled Temporary Christmas Event Mode (Dec 24–25, 2026 PHT; auto-reopens Dec 26 12:00 AM PHT)
  if (nowMs >= CHRISTMAS_START_MS && nowMs < CHRISTMAS_END_MS) {
    return {
      isClosed: true,
      isArchiveMode: false,
      isChristmasEventMode: true,
      mode: 'christmas_event',
      reopensAtIso: CHRISTMAS_EVENT_MODE_END_ISO,
      title: CHRISTMAS_EVENT_MODE_TITLE,
      message: CHRISTMAS_EVENT_MODE_MESSAGE,
    };
  }

  const reopenAtRaw = (env.WISHLIST_EDITING_REOPEN_AT || '').trim();
  const reopenAtMs = reopenAtRaw ? Date.parse(reopenAtRaw) : Number.NaN;
  const hasValidReopen = !Number.isNaN(reopenAtMs);
  const isBeforeReopen = !hasValidReopen || nowMs < reopenAtMs;

  const closeAtRaw = (env.WISHLIST_EDITING_CLOSE_AT || '').trim();
  const closeAtMs = closeAtRaw ? Date.parse(closeAtRaw) : Number.NaN;
  const hasValidCloseAt = !Number.isNaN(closeAtMs);

  // 2. Post-Christmas (at or after Dec 26, 2026 12:00 AM PHT):
  // Open by default so the full application experience remains live.
  if (nowMs >= CHRISTMAS_END_MS) {
    if (hasValidCloseAt && closeAtMs >= CHRISTMAS_END_MS && nowMs >= closeAtMs && isBeforeReopen) {
      return {
        isClosed: true,
        isArchiveMode: false,
        isChristmasEventMode: false,
        mode: 'manual_closed',
        reopensAtIso: hasValidReopen ? reopenAtRaw : null,
        title: WISHLIST_EDITING_CLOSED_TITLE,
        message: WISHLIST_EDITING_CLOSED_MESSAGE,
      };
    }

    return {
      isClosed: false,
      isArchiveMode: false,
      isChristmasEventMode: false,
      mode: 'open',
      reopensAtIso: null,
      title: '',
      message: '',
    };
  }

  // 3. Pre-Christmas (< Dec 24, 2026 12:00 AM PHT)
  const flag = (env.WISHLIST_EDITING_CLOSED || '').trim().toLowerCase();
  const flagClosed = flag === 'true' || flag === '1' || flag === 'yes';

  if ((flagClosed || (hasValidCloseAt && nowMs >= closeAtMs)) && isBeforeReopen) {
    return {
      isClosed: true,
      isArchiveMode: false,
      isChristmasEventMode: false,
      mode: 'manual_closed',
      reopensAtIso: hasValidReopen ? reopenAtRaw : null,
      title: WISHLIST_EDITING_CLOSED_TITLE,
      message: WISHLIST_EDITING_CLOSED_MESSAGE,
    };
  }

  return {
    isClosed: false,
    isArchiveMode: false,
    isChristmasEventMode: false,
    mode: 'open',
    reopensAtIso: null,
    title: '',
    message: '',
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
