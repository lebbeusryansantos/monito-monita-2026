'use server';

import { revalidatePath } from 'next/cache';
import {
  getOrganizerAuthSession,
  renewOrganizerSessionIfNeeded,
} from '../../lib/auth/organizer';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../../lib/supabase/server';
import {
  ChristmasTrackingRecord,
  FulfillmentStatusValue,
  OrganizerOutcomeValue,
  TrackerHistoryEntry,
  TrackerRosterOption,
  isValidFulfillmentStatus,
  isValidOrganizerOutcome,
  validateTrackerNotes,
} from '../../lib/tracking/christmasTracker';
import { loadChristmasTrackingSnapshot } from '../../lib/tracking/christmasTrackerServer';

export type GetChristmasTrackingDataResult =
  | {
      success: true;
      records: ChristmasTrackingRecord[];
      roster: TrackerRosterOption[];
      migrationPending: boolean;
      generatedAtFormatted: string;
    }
  | {
      success: false;
      code: 'UNAUTHORIZED' | 'UNCONFIGURED' | 'DATABASE_ERROR';
      message: string;
    };

export interface SaveChristmasTrackingInput {
  recipientId: string;
  pickerId: string | null;
  fulfillmentStatus: FulfillmentStatusValue;
  organizerOutcome: OrganizerOutcomeValue;
  notes?: string | null;
  actionSource?: string;
  /**
   * Optimistic Concurrency Control version token:
   * - `null` when creating the first-time tracking record for this recipient
   * - Exact previously loaded `updated_at` timestamp when updating an existing record
   */
  expectedUpdatedAt: string | null;
}

export interface SavedChristmasTrackingSnapshot {
  recipientId: string;
  pickerId: string | null;
  fulfillmentStatus: FulfillmentStatusValue;
  organizerOutcome: OrganizerOutcomeValue;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type SaveChristmasTrackingResult =
  | {
      success: true;
      saved: SavedChristmasTrackingSnapshot;
      message: string;
    }
  | {
      success: false;
      code:
        | 'UNAUTHORIZED'
        | 'VALIDATION_ERROR'
        | 'UNCONFIGURED'
        | 'MIGRATION_PENDING'
        | 'CONFLICT'
        | 'DATABASE_ERROR';
      message: string;
      latestSaved?: SavedChristmasTrackingSnapshot | null;
    };

export type GetRecipientHistoryResult =
  | {
      success: true;
      entries: TrackerHistoryEntry[];
    }
  | {
      success: false;
      code: 'UNAUTHORIZED' | 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'MIGRATION_PENDING' | 'DATABASE_ERROR';
      message: string;
    };

/**
 * Server Action: Loads the full organizer-only Christmas Day Gift Tracker dataset.
 * STRICTLY PROTECTED: Enforces server-side HMAC organizer session verification before any DB access.
 */
export async function getChristmasTrackingDataAction(): Promise<GetChristmasTrackingDataResult> {
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return {
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized. An active organizer session is required to access the Christmas Day Gift Tracker.',
    };
  }

  await renewOrganizerSessionIfNeeded(auth.payload);

  const snapshot = await loadChristmasTrackingSnapshot();
  if (!snapshot.success) {
    return snapshot;
  }

  return {
    success: true,
    records: snapshot.records,
    roster: snapshot.roster,
    migrationPending: snapshot.migrationPending,
    generatedAtFormatted: snapshot.generatedAtFormatted,
  };
}

/**
 * Server Action: Saves/updates a single recipient's Christmas Day gift tracking record
 * and writes an immutable entry to `christmas_gift_tracking_history`.
 *
 * Security & Validation guarantees:
 * - Server-side organizer session cookie verification FIRST.
 * - Recipient ID and Picker ID verified dynamically against live `public.participants` table
 *   (no arbitrary picker names allowed outside the registered roster).
 * - Fulfillment status and Organizer outcome validated independently against strict allowlists.
 * - Notes optional; when non-empty, requires at least 3 trimmed characters.
 * - Self-picking and duplicate pickers are allowed (warned in UI, never blocked on intentional exception).
 */
export async function saveChristmasTrackingRecordAction(
  input: SaveChristmasTrackingInput
): Promise<SaveChristmasTrackingResult> {
  // 1. Strict Server-Side Organizer Authorization
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return {
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized. Your organizer session has expired or is invalid. Please unlock again.',
    };
  }

  await renewOrganizerSessionIfNeeded(auth.payload);

  // 2. Validate input shape, version token & allowed enum values
  const recipientId = typeof input?.recipientId === 'string' ? input.recipientId.trim() : '';
  if (!recipientId) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Recipient identifier is required.',
    };
  }

  const hasValidExpectedVersion =
    input?.expectedUpdatedAt === null ||
    (typeof input?.expectedUpdatedAt === 'string' && input.expectedUpdatedAt.trim().length > 0);
  if (!hasValidExpectedVersion) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Version token is required to prevent overwriting concurrent edits. Please refresh and try again.',
    };
  }
  const expectedUpdatedAt =
    input.expectedUpdatedAt === null ? null : input.expectedUpdatedAt.trim();

  const rawPickerId =
    input?.pickerId === null || input?.pickerId === undefined || input?.pickerId === ''
      ? null
      : typeof input.pickerId === 'string'
      ? input.pickerId.trim()
      : '__INVALID__';

  if (rawPickerId === '__INVALID__') {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid picker selection.',
    };
  }

  if (!isValidFulfillmentStatus(input?.fulfillmentStatus)) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid gift fulfillment status selected.',
    };
  }

  if (!isValidOrganizerOutcome(input?.organizerOutcome)) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid organizer outcome selected.',
    };
  }

  const notesCheck = validateTrackerNotes(input?.notes);
  if (!notesCheck.isValid) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: notesCheck.error || 'Notes must be at least 3 characters (or leave empty).',
    };
  }

  const actionSource =
    typeof input?.actionSource === 'string' && input.actionSource.trim().length > 0
      ? input.actionSource.trim().slice(0, 60)
      : 'manual';

  // 3. Verify database server client
  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Database credentials are not configured in this environment.',
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Server-side database client could not be initialized.',
    };
  }

  try {
    // 4. Authoritative Roster Verification (recipientId and optional pickerId must exist in public.participants)
    const idsToCheck = rawPickerId ? Array.from(new Set([recipientId, rawPickerId])) : [recipientId];
    const { data: validParticipants, error: rosterErr } = await client
      .from('participants')
      .select('id, name')
      .in('id', idsToCheck);

    if (rosterErr) {
      console.error('[Christmas Tracker] Roster verification failed:', rosterErr.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not verify participant roster. Please try again.',
      };
    }

    const foundIds = new Set((validParticipants || []).map((p) => p.id));
    if (!foundIds.has(recipientId)) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Recipient does not exist in the registered participant roster.',
      };
    }

    if (rawPickerId && !foundIds.has(rawPickerId)) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Selected picker must be a registered participant on the roster.',
      };
    }

    // 5. Atomic database-level Optimistic Concurrency Control (OCC)
    // - First-time record (expectedUpdatedAt === null): atomic INSERT protected by UNIQUE(recipient_id)
    // - Existing record (expectedUpdatedAt !== null): atomic conditional UPDATE WHERE recipient_id AND updated_at match
    interface TrackingRowDb {
      recipient_id: string;
      picker_id: string | null;
      fulfillment_status: string;
      organizer_outcome: string;
      notes: string | null;
      created_at: string | null;
      updated_at: string | null;
    }

    const toSnapshot = (row: TrackingRowDb, fallbackNow: string): SavedChristmasTrackingSnapshot => ({
      recipientId: row.recipient_id,
      pickerId: row.picker_id ?? null,
      fulfillmentStatus: isValidFulfillmentStatus(row.fulfillment_status)
        ? row.fulfillment_status
        : 'not_started',
      organizerOutcome: isValidOrganizerOutcome(row.organizer_outcome)
        ? row.organizer_outcome
        : 'pending',
      notes: row.notes ?? '',
      createdAt: row.created_at || fallbackNow,
      updatedAt: row.updated_at || fallbackNow,
    });

    const loadLatestSnapshot = async (fallbackNow: string): Promise<SavedChristmasTrackingSnapshot | null> => {
      const { data: latestRow } = await client
        .from('christmas_gift_tracking')
        .select('recipient_id, picker_id, fulfillment_status, organizer_outcome, notes, created_at, updated_at')
        .eq('recipient_id', recipientId)
        .maybeSingle();
      return latestRow ? toSnapshot(latestRow as TrackingRowDb, fallbackNow) : null;
    };

    const now = new Date().toISOString();
    let prev: TrackingRowDb | null = null;
    let savedRow: TrackingRowDb | null = null;

    if (expectedUpdatedAt === null) {
      // Case A: First-time tracking record creation — atomic INSERT guarded by UNIQUE(recipient_id)
      const { data: insertedRow, error: insertErr } = await client
        .from('christmas_gift_tracking')
        .insert({
          recipient_id: recipientId,
          picker_id: rawPickerId,
          fulfillment_status: input.fulfillmentStatus,
          organizer_outcome: input.organizerOutcome,
          notes: notesCheck.normalized,
          updated_at: now,
        })
        .select('recipient_id, picker_id, fulfillment_status, organizer_outcome, notes, created_at, updated_at')
        .single();

      if (insertErr) {
        if (insertErr.code === '42P01' || insertErr.message?.includes('christmas_gift_tracking')) {
          return {
            success: false,
            code: 'MIGRATION_PENDING',
            message:
              'The christmas_gift_tracking database migration has not been applied yet. Please apply migration 20261202000001_create_christmas_gift_tracking.sql in Supabase first.',
          };
        }
        if (insertErr.code === '23505') {
          const latestSaved = await loadLatestSnapshot(now);
          return {
            success: false,
            code: 'CONFLICT',
            message:
              'Another organizer already saved a tracking record for this recipient. Load the latest record to review their changes before saving again.',
            latestSaved,
          };
        }
        console.error('[Christmas Tracker] Atomic insert failed:', insertErr.message);
        return {
          success: false,
          code: 'DATABASE_ERROR',
          message: 'Failed to save Christmas Day tracking record. Please try again.',
        };
      }

      savedRow = insertedRow as TrackingRowDb;
    } else {
      // Case B: Update existing tracking record — read previous snapshot for history diff,
      // then execute atomic conditional UPDATE matching recipient_id AND expectedUpdatedAt.
      const { data: existingRow, error: existingErr } = await client
        .from('christmas_gift_tracking')
        .select('recipient_id, picker_id, fulfillment_status, organizer_outcome, notes, created_at, updated_at')
        .eq('recipient_id', recipientId)
        .maybeSingle();

      if (existingErr) {
        if (existingErr.code === '42P01' || existingErr.message?.includes('christmas_gift_tracking')) {
          return {
            success: false,
            code: 'MIGRATION_PENDING',
            message:
              'The christmas_gift_tracking database migration has not been applied yet. Please apply migration 20261202000001_create_christmas_gift_tracking.sql in Supabase first.',
          };
        }
        console.error('[Christmas Tracker] Failed to read existing tracking record:', existingErr.message);
        return {
          success: false,
          code: 'DATABASE_ERROR',
          message: 'Could not read current tracking record. Please try again.',
        };
      }

      prev = existingRow as TrackingRowDb | null;

      const { data: updatedRows, error: updateErr } = await client
        .from('christmas_gift_tracking')
        .update({
          picker_id: rawPickerId,
          fulfillment_status: input.fulfillmentStatus,
          organizer_outcome: input.organizerOutcome,
          notes: notesCheck.normalized,
          updated_at: now,
        })
        .eq('recipient_id', recipientId)
        .eq('updated_at', expectedUpdatedAt)
        .select('recipient_id, picker_id, fulfillment_status, organizer_outcome, notes, created_at, updated_at');

      if (updateErr) {
        if (updateErr.code === '42P01' || updateErr.message?.includes('christmas_gift_tracking')) {
          return {
            success: false,
            code: 'MIGRATION_PENDING',
            message:
              'The christmas_gift_tracking database migration has not been applied yet. Please apply migration 20261202000001_create_christmas_gift_tracking.sql in Supabase first.',
          };
        }
        console.error('[Christmas Tracker] Atomic conditional update failed:', updateErr.message);
        return {
          success: false,
          code: 'DATABASE_ERROR',
          message: 'Failed to save Christmas Day tracking record. Please try again.',
        };
      }

      if (!updatedRows || updatedRows.length === 0) {
        const latestSaved = await loadLatestSnapshot(now);
        return {
          success: false,
          code: 'CONFLICT',
          message:
            'Another organizer updated this recipient since you loaded it. Load the latest record to review their changes before saving again.',
          latestSaved,
        };
      }

      savedRow = updatedRows[0] as TrackingRowDb;
    }

    if (!savedRow) {
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Failed to confirm saved Christmas Day tracking record. Please try again.',
      };
    }

    // 6. Write immutable append-only organizer audit history entry (non-blocking if history insert fails)
    try {
      const { error: historyErr } = await client
        .from('christmas_gift_tracking_history')
        .insert({
          recipient_id: recipientId,
          previous_picker_id: prev?.picker_id ?? null,
          new_picker_id: rawPickerId,
          previous_fulfillment_status: prev?.fulfillment_status ?? null,
          new_fulfillment_status: input.fulfillmentStatus,
          previous_organizer_outcome: prev?.organizer_outcome ?? null,
          new_organizer_outcome: input.organizerOutcome,
          previous_notes: prev?.notes ?? null,
          new_notes: notesCheck.normalized,
          action_source: actionSource,
          changed_at: savedRow.updated_at || now,
        });
      if (historyErr) {
        console.warn('[Christmas Tracker Warning] Failed to log tracking history:', historyErr.message);
      }
    } catch (histEx: unknown) {
      const hMsg = histEx instanceof Error ? histEx.message : String(histEx);
      console.warn('[Christmas Tracker Warning] Unexpected history logging error:', hMsg);
    }

    revalidatePath('/organizer/christmas-tracker');
    revalidatePath('/christmas-exhibit');

    return {
      success: true,
      saved: toSnapshot(savedRow, now),
      message: 'Tracking record saved.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Christmas Tracker] Unexpected save error:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'An unexpected server error occurred while saving. Please try again.',
    };
  }
}

/**
 * Server Action: Fetches recent organizer tracking change history for a specific recipient.
 * STRICTLY PROTECTED: Enforces server-side organizer session verification.
 */
export async function getRecipientTrackingHistoryAction(
  recipientId: string
): Promise<GetRecipientHistoryResult> {
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return {
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized. An active organizer session is required.',
    };
  }

  await renewOrganizerSessionIfNeeded(auth.payload);

  const cleanRecipientId = typeof recipientId === 'string' ? recipientId.trim() : '';
  if (!cleanRecipientId) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Recipient identifier is required.',
    };
  }

  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Database credentials are not configured.',
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Server-side database client could not be initialized.',
    };
  }

  try {
    const { data, error } = await client
      .from('christmas_gift_tracking_history')
      .select(
        'id, recipient_id, previous_picker_id, new_picker_id, previous_fulfillment_status, new_fulfillment_status, previous_organizer_outcome, new_organizer_outcome, previous_notes, new_notes, action_source, changed_at'
      )
      .eq('recipient_id', cleanRecipientId)
      .order('changed_at', { ascending: false })
      .limit(25);

    if (error) {
      if (error.code === '42P01' || error.message?.includes('christmas_gift_tracking_history')) {
        return {
          success: false,
          code: 'MIGRATION_PENDING',
          message: 'Tracking history table is not created yet until the migration is applied.',
        };
      }
      console.error('[Christmas Tracker] History query error:', error.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Failed to load tracking history.',
      };
    }

    const entries: TrackerHistoryEntry[] = (data || []).map((row) => ({
      id: row.id,
      recipientId: row.recipient_id,
      previousPickerId: row.previous_picker_id ?? null,
      newPickerId: row.new_picker_id ?? null,
      previousFulfillmentStatus: isValidFulfillmentStatus(row.previous_fulfillment_status)
        ? row.previous_fulfillment_status
        : null,
      newFulfillmentStatus: isValidFulfillmentStatus(row.new_fulfillment_status)
        ? row.new_fulfillment_status
        : 'not_started',
      previousOrganizerOutcome: isValidOrganizerOutcome(row.previous_organizer_outcome)
        ? row.previous_organizer_outcome
        : null,
      newOrganizerOutcome: isValidOrganizerOutcome(row.new_organizer_outcome)
        ? row.new_organizer_outcome
        : 'pending',
      previousNotes: row.previous_notes ?? null,
      newNotes: row.new_notes ?? null,
      actionSource: row.action_source || 'manual',
      changedAt: row.changed_at,
    }));

    return { success: true, entries };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Christmas Tracker] Unexpected history error:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'An unexpected error occurred while loading tracking history.',
    };
  }
}
