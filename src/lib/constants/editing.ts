/**
 * Monito Monita 2026 — Central Wishlist Editing Closure Configuration
 *
 * Editing is currently OPEN so family members can still update their wishlists
 * (with an explicit confirmation warning before every edit).
 *
 * How to close wishlist editing in the future (server-enforced + UI-reflected):
 *   Option A (Immediate lock):
 *     Set environment variable `WISHLIST_EDITING_CLOSED="true"` in Vercel and redeploy.
 *   Option B (Scheduled cutoff in Philippine Time):
 *     Set `WISHLIST_EDITING_CLOSE_AT="2026-12-20T23:59:59+08:00"` in Vercel and redeploy.
 *
 * When closed:
 * - All wishlist submission, edit, image upload, acknowledgment, and draft-save Server
 *   Actions are rejected server-side (preventing direct requests or stale-tab bypasses).
 * - Public wishlist viewing and the Complete Wishlist PDF download remain fully open.
 */

export const WISHLIST_EDITING_CLOSED_TITLE = 'Wishlist Editing Has Closed';

export const WISHLIST_EDITING_CLOSED_MESSAGE =
  'Wishlist editing has now closed for Monito Monita 2026 so family members can shop with confidence. You can still browse all wishlists and download the complete PDF list.';

export const WISHLIST_EDITING_CLOSING_SOON_NOTICE =
  'Editing access will also be closing soon.';

export interface EditingClosureEnv {
  WISHLIST_EDITING_CLOSED?: string;
  WISHLIST_EDITING_CLOSE_AT?: string;
}

/**
 * Evaluates whether wishlist editing/submission is currently closed.
 * Returns `false` under the current default configuration (editing remains open).
 */
export function isWishlistEditingClosed(
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): boolean {
  const flag = (env.WISHLIST_EDITING_CLOSED || '').trim().toLowerCase();
  if (flag === 'true' || flag === '1' || flag === 'yes') {
    return true;
  }

  const closeAtRaw = (env.WISHLIST_EDITING_CLOSE_AT || '').trim();
  if (closeAtRaw) {
    const closeAtMs = Date.parse(closeAtRaw);
    if (!Number.isNaN(closeAtMs) && now.getTime() >= closeAtMs) {
      return true;
    }
  }

  return false;
}
