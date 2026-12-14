import { NextResponse } from 'next/server';
import { DEFAULT_ACTIVITY_LIMIT } from '../../../lib/activity/familyActivity';
import { getRecentFamilyActivityEvents } from '../../../lib/activity/familyActivityServer';

/**
 * GET /api/family-activity
 *
 * Returns ONLY the latest 5 public wishlist submission/edit activity records:
 * `{ id, participantName, action, occurredAt, editNumber? }`.
 *
 * Security & privacy guarantees:
 * - Uses the existing least-privileged anonymous Supabase key (never widens RLS).
 * - Never queries or returns gift names, prices, images, specifications, organizer notes,
 *   draft autosaves, emails, or internal database identifiers.
 * - Preserves repeated edits by the same participant as separate activity events.
 */
export async function GET() {
  try {
    const result = await getRecentFamilyActivityEvents(undefined, DEFAULT_ACTIVITY_LIMIT);

    return NextResponse.json(
      {
        events: result.events,
        live: result.live,
        fetchedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Family Activity API Error]:', message);

    return NextResponse.json(
      {
        events: [],
        live: false,
        fetchedAt: new Date().toISOString(),
      },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  }
}
