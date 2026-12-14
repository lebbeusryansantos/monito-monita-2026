import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Participant } from '../../types';
import { isSupabaseConfigured } from '../data/catalog';
import {
  ActivitySourceRow,
  DEFAULT_ACTIVITY_LIMIT,
  FamilyActivityEvent,
  PersistedActivityRow,
  deriveFamilyActivityFromParticipants,
  deriveFamilyActivityFromRows,
  normalizePersistedActivityRows,
} from './familyActivity';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export interface FamilyActivityLoadResult {
  events: FamilyActivityEvent[];
  live: boolean;
  source: 'activity_log' | 'wishlist_timestamps' | 'mock';
}

/**
 * Server-side loader for the latest 5 strictly sanitized public family activity events.
 *
 * Strategy:
 * 1. First queries `public.family_activity_events` (using least-privileged anon key on
 *    strictly public columns: `participant_name, action, occurred_at, edit_number`),
 *    which preserves EVERY repeated edit by the same participant plus exact edit counts.
 * 2. Automatically falls back to `public_catalog_view` + `wishlists` timestamps (emitting
 *    both initial submissions and participant edits as distinct non-collapsed events) if
 *    the `family_activity_events` migration has not yet been applied.
 *
 * Security: Never selects gift names, prices, images, specifications, organizer notes,
 * drafts, emails, or internal IDs.
 */
export async function getRecentFamilyActivityEvents(
  fallbackParticipants?: readonly Participant[],
  limit: number = DEFAULT_ACTIVITY_LIMIT
): Promise<FamilyActivityLoadResult> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabasePublishableKey) {
    return {
      events: fallbackParticipants
        ? deriveFamilyActivityFromParticipants(fallbackParticipants, limit)
        : [],
      live: false,
      source: 'mock',
    };
  }

  const publicClient = createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Prefer durable `public.family_activity_events` table (supports repeated edits + exact edit counts)
  try {
    const { data: persistedRows, error: persistedError } = await publicClient
      .from('family_activity_events')
      .select('participant_name, action, occurred_at, edit_number')
      .order('occurred_at', { ascending: false })
      .limit(limit);

    if (!persistedError && Array.isArray(persistedRows) && persistedRows.length > 0) {
      return {
        events: normalizePersistedActivityRows(
          persistedRows as PersistedActivityRow[],
          limit
        ),
        live: true,
        source: 'activity_log',
      };
    }
  } catch {
    // Migration may not yet be applied; continue cleanly to timestamp fallback
  }

  // 2. Fallback: project minimal timestamps from `public_catalog_view` + `wishlists`
  const { data: catalogRows, error: catalogError } = await publicClient
    .from('public_catalog_view')
    .select('participant_id, participant_name, submitted_at');

  if (catalogError) {
    throw new Error(catalogError.message);
  }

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
    // Non-blocking fallback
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

  return {
    events: deriveFamilyActivityFromRows(sourceRows, limit),
    live: true,
    source: 'wishlist_timestamps',
  };
}
