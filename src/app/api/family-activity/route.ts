import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  ActivitySourceRow,
  DEFAULT_ACTIVITY_LIMIT,
  deriveFamilyActivityFromRows,
} from '../../../lib/activity/familyActivity';
import { isSupabaseConfigured } from '../../../lib/data/catalog';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * GET /api/family-activity
 *
 * Returns ONLY the latest 5 public wishlist submission/edit activity records:
 * `{ id, participantName, action, occurredAt }`.
 *
 * Security & privacy guarantees:
 * - Uses the existing least-privileged anonymous Supabase key (never widens RLS).
 * - Never queries or returns gift names, prices, images, specifications, organizer notes,
 *   draft autosaves, emails, or internal database identifiers.
 * - Organizer notes cannot trigger activity because `participant_edited_at` is isolated.
 */
export async function GET() {
  if (!isSupabaseConfigured || !supabaseUrl || !supabasePublishableKey) {
    return NextResponse.json(
      {
        events: [],
        live: false,
        fetchedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  }

  try {
    const publicClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Strictly project only non-sensitive public fields (name + original submitted_at)
    const { data: catalogRows, error: catalogError } = await publicClient
      .from('public_catalog_view')
      .select('participant_id, participant_name, submitted_at');

    if (catalogError) {
      throw new Error(catalogError.message);
    }

    // Enrich with participant_edited_at (immune to organizer notes) with safe fallback
    let hasParticipantEditedCol = false;
    const metaByParticipant = new Map<
      string,
      { participant_edited_at?: string | null; updated_at?: string | null }
    >();

    try {
      const { data: metaRows, error: metaError } = await publicClient
        .from('wishlists')
        .select('participant_id, participant_edited_at, updated_at');

      if (!metaError && metaRows) {
        hasParticipantEditedCol = true;
        for (const row of metaRows) {
          metaByParticipant.set(row.participant_id, {
            participant_edited_at: row.participant_edited_at ?? null,
            updated_at: row.updated_at ?? null,
          });
        }
      } else if (metaError) {
        const { data: legacyRows } = await publicClient
          .from('wishlists')
          .select('participant_id, updated_at');
        if (legacyRows) {
          for (const row of legacyRows) {
            metaByParticipant.set(row.participant_id, {
              updated_at: row.updated_at ?? null,
            });
          }
        }
      }
    } catch {
      // Non-blocking fallback: continue with original submission timestamps
    }

    const sourceRows: ActivitySourceRow[] = (catalogRows || []).map((row) => {
      const meta = metaByParticipant.get(row.participant_id);
      return {
        participantKey: row.participant_id,
        participantName: row.participant_name,
        submittedAt: row.submitted_at,
        participantEditedAt: meta?.participant_edited_at ?? null,
        updatedAt: meta?.updated_at ?? null,
        hasParticipantEditedCol,
      };
    });

    const events = deriveFamilyActivityFromRows(sourceRows, DEFAULT_ACTIVITY_LIMIT);

    return NextResponse.json(
      {
        events,
        live: true,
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
