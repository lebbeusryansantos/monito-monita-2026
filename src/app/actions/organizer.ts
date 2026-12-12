'use server';

import { revalidatePath } from 'next/cache';
import {
  verifyOrganizerPassphrase,
  createOrganizerSessionToken,
  setOrganizerSessionCookie,
  clearOrganizerSessionCookie,
  getOrganizerAuthSession,
} from '../../lib/auth/organizer';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../../lib/supabase/server';
import { deleteWishlistImageFromStorage } from '../../lib/storage/imageService';
import { isSubmissionLate } from '../../lib/constants/deadline';
import { FAMILY_GROUPS } from '../../data/mockData';
import { scheduleWishlistNotification } from '../../lib/notifications/wishlistNotifications';
import {
  resolveOrganizerNote,
  validateOrganizerNoteInput,
} from '../../lib/organizer/notes';

// Official 31 Registered Participants Set
const VALID_PARTICIPANT_IDS = new Set([
  'p-ryan', 'p-aries', 'p-maribel', 'p-arianne',
  'p-ian', 'p-arnel', 'p-edna', 'p-ira',
  'p-aren', 'p-luisa',
  'p-john-mark', 'p-maine',
  'p-almer', 'p-may',
  'p-iggy', 'p-diane', 'p-leah',
  'p-jun', 'p-tess', 'p-yha-nho', 'p-yhee-nha',
  'p-rj', 'p-yheen-yan', 'p-az',
  'p-yhee-nho', 'p-jean', 'p-eon',
  'p-marit', 'p-roel',
  'p-lorenz', 'p-hazel'
]);

export interface OrganizerAuditRecord {
  participantId: string;
  name: string;
  groupId: string;
  groupName: string;
  organizerNote?: string;
  wishlist?: {
    id: string;
    giftName: string;
    unitPrice: number;
    quantity: number;
    totalCost: number;
    excess: number;
    imageUrl?: string;
    organizerNote?: string;
    status: string;
    submittedAt?: string;
    updatedAt?: string;
    editedAt?: string;
    isLate?: boolean;
    isEdited?: boolean;
    editorAcknowledgment?: 'self' | 'behalf';
    editorAcknowledgedAt?: string;
  };
  fulfillment?: {
    grantedOnTheDay: boolean | null;
    pickedBy: string;
    notes?: string;
  };
}

export interface UpdateFulfillmentInput {
  participantId: string;
  grantedOnTheDay: boolean | null;
  pickedBy?: string;
  notes?: string;
}

export interface SaveOrganizerNoteInput {
  participantId: string;
  note: string | null;
}

export interface ForceDeleteWishlistInput {
  participantId: string;
  expectedWishlistId?: string;
}

export type ForceDeleteWishlistResult =
  | {
      success: true;
      message: string;
      deletedWishlistId: string;
      participantId: string;
      isMockFallback?: boolean;
    }
  | {
      success: false;
      code: 'UNAUTHORIZED' | 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'DATABASE_ERROR' | 'NOT_FOUND';
      message: string;
      isMockFallback?: boolean;
    };

/**
 * Server Action: Authenticates an organizer with the server-side passphrase.
 * On success, issues a cryptographically signed, expiring HTTP-only session cookie.
 * Provides clear diagnostic feedback if server environment configuration is missing,
 * without exposing secret values or compromising security.
 */
export async function loginOrganizerAction(
  passphrase: string
): Promise<
  | { success: true }
  | {
      success: false;
      code: 'EMPTY_PASSPHRASE' | 'UNCONFIGURED' | 'INVALID_PASSPHRASE' | 'UNCONFIGURED_SECRET';
      message: string;
    }
> {
  if (!passphrase || typeof passphrase !== 'string' || !passphrase.trim()) {
    return {
      success: false,
      code: 'EMPTY_PASSPHRASE',
      message: 'Organizer passphrase is required.',
    };
  }

  const authCheck = verifyOrganizerPassphrase(passphrase);
  if (!authCheck.isConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message:
        'The organizer passphrase is not configured in the server environment. If you recently saved environment variables in Vercel, please trigger a Redeploy in your Vercel dashboard so the deployment can load them.',
    };
  }

  if (!authCheck.isValid) {
    return {
      success: false,
      code: 'INVALID_PASSPHRASE',
      message: 'Incorrect organizer passphrase. Please check your passphrase and try again.',
    };
  }

  const token = createOrganizerSessionToken();
  if (!token) {
    return {
      success: false,
      code: 'UNCONFIGURED_SECRET',
      message:
        'The organizer session signing secret is not configured on the server. Please ensure ORGANIZER_SESSION_SECRET is set in Vercel and redeploy.',
    };
  }

  await setOrganizerSessionCookie(token);
  return { success: true };
}

/**
 * Server Action: Logs out the organizer by clearing the session cookie.
 */
export async function logoutOrganizerAction(): Promise<{ success: true }> {
  await clearOrganizerSessionCookie();
  return { success: true };
}

/**
 * Server Action: Checks if the current request has an active, valid organizer session.
 */
export async function getOrganizerSessionStatusAction(): Promise<{ isAuthenticated: boolean }> {
  const auth = await getOrganizerAuthSession();
  return { isAuthenticated: auth.isAuthorized };
}

/**
 * Server Action: Retrieves confidential Revelation Day audit data.
 * STRICTLY PROTECTED: Independent session verification check.
 */
export async function getOrganizerAuditDataAction(): Promise<
  | { success: true; records: OrganizerAuditRecord[] }
  | { success: false; code: 'UNAUTHORIZED' | 'UNCONFIGURED' | 'DATABASE_ERROR'; message: string }
> {
  // Authorization Boundary Check
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return {
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized. An active organizer session is required.',
    };
  }

  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Supabase database credentials are not configured in this environment.',
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Server database client could not be initialized.',
    };
  }

  try {
    // 1. Fetch all participants with their family groups
    const { data: participantsData, error: pError } = await client
      .from('participants')
      .select('id, name, family_group_id, display_order, family_groups(code, name)')
      .order('display_order', { ascending: true });

    if (pError || !participantsData) {
      console.error('[Organizer Action Error] Failed to fetch participants:', pError?.message);
      return { success: false, code: 'DATABASE_ERROR', message: 'Failed to load participants.' };
    }

    // 2. Fetch all wishlists (including private organizer_note, participant_edited_at, and editor acknowledgment)
    type OrganizerWishlistRow = {
      id: string;
      participant_id: string;
      gift_name: string;
      unit_price: number | string;
      quantity: number | string;
      total_cost: number | string;
      excess: number | string;
      image_url: string | null;
      organizer_note: string | null;
      status: string;
      submitted_at: string | null;
      updated_at: string | null;
      participant_edited_at?: string | null;
      editor_acknowledgment?: 'self' | 'behalf' | null;
      editor_acknowledged_at?: string | null;
    };

    let wishlistsData: OrganizerWishlistRow[] | null = null;
    let wError: { message: string; code?: string } | null = null;
    let hasParticipantEditedCol = true;

    const fullWishlistQuery = await client
      .from('wishlists')
      .select(
        'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, image_url, organizer_note, status, submitted_at, updated_at, participant_edited_at, editor_acknowledgment, editor_acknowledged_at'
      );

    if (fullWishlistQuery.error && fullWishlistQuery.error.code === '42703') {
      // Fallback when Phase 3 migration (`participant_edited_at`) has not yet been applied
      hasParticipantEditedCol = false;
      const legacyWishlistQuery = await client
        .from('wishlists')
        .select(
          'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, image_url, organizer_note, status, submitted_at, updated_at, editor_acknowledgment, editor_acknowledged_at'
        );

      if (legacyWishlistQuery.error && legacyWishlistQuery.error.code === '42703') {
        const baseWishlistQuery = await client
          .from('wishlists')
          .select(
            'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, image_url, organizer_note, status, submitted_at, updated_at'
          );
        wishlistsData = baseWishlistQuery.data as OrganizerWishlistRow[] | null;
        wError = baseWishlistQuery.error;
      } else {
        wishlistsData = legacyWishlistQuery.data as OrganizerWishlistRow[] | null;
        wError = legacyWishlistQuery.error;
      }
    } else {
      wishlistsData = fullWishlistQuery.data as OrganizerWishlistRow[] | null;
      wError = fullWishlistQuery.error;
    }

    if (wError) {
      console.error('[Organizer Action Error] Failed to fetch wishlists:', wError.message);
      return { success: false, code: 'DATABASE_ERROR', message: 'Failed to load wishlists.' };
    }

    // 3. Fetch confidential fulfillments
    const { data: fulfillmentsData, error: fError } = await client
      .from('fulfillments')
      .select('id, participant_id, granted_on_the_day, picked_by, notes');

    if (fError) {
      console.error('[Organizer Action Error] Failed to fetch fulfillments:', fError.message);
      return { success: false, code: 'DATABASE_ERROR', message: 'Failed to load fulfillments.' };
    }

    // 4. Fetch persisted edit acknowledgments from Supabase (confidential service_role only)
    // Ordered newest-first so the first entry per participant is the most recent acknowledgment.
    const latestAckByParticipant = new Map<
      string,
      { type: 'self' | 'behalf'; acknowledgedAt: string }
    >();
    try {
      const { data: ackRows, error: ackError } = await client
        .from('edit_acknowledgments')
        .select('participant_id, acknowledgment_type, acknowledged_at')
        .order('acknowledged_at', { ascending: false });

      if (!ackError && ackRows) {
        for (const row of ackRows) {
          if (
            row.participant_id &&
            !latestAckByParticipant.has(row.participant_id) &&
            (row.acknowledgment_type === 'self' || row.acknowledgment_type === 'behalf')
          ) {
            latestAckByParticipant.set(row.participant_id, {
              type: row.acknowledgment_type,
              acknowledgedAt: row.acknowledged_at,
            });
          }
        }
      } else if (ackError) {
        console.error(
          '[Organizer Action Warning] Could not load edit_acknowledgments:',
          ackError.message
        );
      }
    } catch {
      // Non-blocking fallback: organizer audit still loads even if table query fails
    }

    // 5. Fetch private participant-level organizer notes (strictly service_role only)
    // Gracefully ignores undefined-table error (42P01) if migration has not yet been applied.
    const organizerNoteMap = new Map<string, string | null>();
    try {
      const { data: noteRows, error: noteError } = await client
        .from('organizer_notes')
        .select('participant_id, note');

      if (!noteError && noteRows) {
        for (const row of noteRows) {
          if (row.participant_id) {
            organizerNoteMap.set(row.participant_id, row.note ?? null);
          }
        }
      } else if (noteError && noteError.code !== '42P01') {
        console.error(
          '[Organizer Action Warning] Could not load organizer_notes:',
          noteError.message
        );
      }
    } catch {
      // Non-blocking fallback: organizer audit still loads using wishlists.organizer_note
    }

    const wishlistMap = new Map<string, OrganizerWishlistRow>();
    (wishlistsData || []).forEach((w) => wishlistMap.set(w.participant_id, w));

    const fulfillmentMap = new Map();
    (fulfillmentsData || []).forEach((f) => fulfillmentMap.set(f.participant_id, f));

    const sortedParticipants = [...participantsData].sort((a, b) => {
      const grpA = Array.isArray(a.family_groups) ? a.family_groups[0] : a.family_groups;
      const grpB = Array.isArray(b.family_groups) ? b.family_groups[0] : b.family_groups;
      const codeA = grpA?.code || a.family_group_id;
      const codeB = grpB?.code || b.family_group_id;
      const codeCmp = codeA.localeCompare(codeB);
      if (codeCmp !== 0) return codeCmp;
      if (a.display_order !== b.display_order) return a.display_order - b.display_order;
      return a.name.localeCompare(b.name);
    });

    const records: OrganizerAuditRecord[] = sortedParticipants.map((p) => {
      const w = wishlistMap.get(p.id);
      const f = fulfillmentMap.get(p.id);
      const groupObj = Array.isArray(p.family_groups) ? p.family_groups[0] : p.family_groups;
      const groupName = groupObj?.name || p.family_group_id;
      const resolvedNote = resolveOrganizerNote(
        organizerNoteMap.has(p.id),
        organizerNoteMap.get(p.id),
        w?.organizer_note
      );

      // Prefer acknowledgment persisted directly on the active wishlist row;
      // fall back to latest persisted row in `edit_acknowledgments` for historical records.
      const tableAck = latestAckByParticipant.get(p.id);
      const resolvedAck = w?.editor_acknowledgment
        ? {
            type: w.editor_acknowledgment,
            acknowledgedAt: w.editor_acknowledged_at || undefined,
          }
        : tableAck;

      const isEdited = w
        ? hasParticipantEditedCol
          ? Boolean(w.participant_edited_at)
          : Boolean(
              w.updated_at &&
                w.submitted_at &&
                new Date(w.updated_at).getTime() - new Date(w.submitted_at).getTime() > 1000
            )
        : false;

      return {
        participantId: p.id,
        name: p.name,
        groupId: p.family_group_id,
        groupName,
        organizerNote: resolvedNote,
        wishlist: w
          ? {
              id: w.id,
              giftName: w.gift_name,
              unitPrice: Number(w.unit_price),
              quantity: Number(w.quantity),
              totalCost: Number(w.total_cost),
              excess: Number(w.excess),
              imageUrl: w.image_url || undefined,
              organizerNote: resolvedNote,
              status: w.status,
              submittedAt: w.submitted_at || undefined,
              updatedAt: (hasParticipantEditedCol ? w.participant_edited_at : w.updated_at) || w.submitted_at || undefined,
              editedAt: isEdited
                ? (hasParticipantEditedCol ? w.participant_edited_at : w.updated_at) || undefined
                : undefined,
              isLate: isSubmissionLate(w.submitted_at),
              isEdited,
              editorAcknowledgment: resolvedAck?.type,
              editorAcknowledgedAt: resolvedAck?.acknowledgedAt,
            }
          : undefined,
        fulfillment: {
          grantedOnTheDay: f ? f.granted_on_the_day : null,
          pickedBy: f?.picked_by || '',
          notes: f?.notes || undefined,
        },
      };
    });

    return { success: true, records };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Organizer Action Error] Unexpected failure:', msg);
    return { success: false, code: 'DATABASE_ERROR', message: 'An unexpected database error occurred.' };
  }
}

/**
 * Server Action: Updates a participant's confidential fulfillment record on Revelation Day.
 * STRICTLY PROTECTED: Independent session verification check.
 */
export async function updateFulfillmentAction(
  input: UpdateFulfillmentInput
): Promise<
  | { success: true; fulfillment: { grantedOnTheDay: boolean | null; pickedBy: string; notes?: string } }
  | { success: false; code: 'UNAUTHORIZED' | 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'DATABASE_ERROR'; message: string }
> {
  // Authorization Boundary Check
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Unauthorized. An active organizer session is required.' };
  }

  // Validation
  if (!input.participantId || !VALID_PARTICIPANT_IDS.has(input.participantId.trim())) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  const cleanParticipantId = input.participantId.trim();
  const pickedBy = input.pickedBy?.trim() || '';
  if (pickedBy.length > 100) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Donor name must be 100 characters or less.' };
  }

  const notes = input.notes?.trim() || null;
  if (notes && notes.length > 500) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Notes must be 500 characters or less.' };
  }

  if (input.grantedOnTheDay !== null && typeof input.grantedOnTheDay !== 'boolean') {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Fulfillment status must be true, false, or null.' };
  }

  if (!isSupabaseServerConfigured) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database credentials not configured.' };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database client could not be initialized.' };
  }

  try {
    const now = new Date().toISOString();
    const { data: updated, error } = await client
      .from('fulfillments')
      .upsert(
        {
          participant_id: cleanParticipantId,
          granted_on_the_day: input.grantedOnTheDay,
          picked_by: pickedBy,
          notes,
          updated_at: now,
        },
        { onConflict: 'participant_id' }
      )
      .select('granted_on_the_day, picked_by, notes')
      .single();

    if (error || !updated) {
      console.error('[Organizer Action Error] Failed to update fulfillment:', error?.message);
      return { success: false, code: 'DATABASE_ERROR', message: 'Failed to update fulfillment record.' };
    }

    revalidatePath('/');
    return {
      success: true,
      fulfillment: {
        grantedOnTheDay: updated.granted_on_the_day,
        pickedBy: updated.picked_by || '',
        notes: updated.notes || undefined,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Organizer Action Error] Unexpected fulfillment error:', msg);
    return { success: false, code: 'DATABASE_ERROR', message: 'An unexpected database error occurred.' };
  }
}

/**
 * Server Action: Saves, edits, or clears a private organizer note for any registered participant
 * (both participants with an active wishlist and participants awaiting wishlist submission).
 * STRICTLY PROTECTED: Independent session verification check.
 *
 * Persistence strategy:
 * - Primary store: `public.organizer_notes` (strictly private, service_role only, supports all
 *   31 participants without ever touching `wishlists.updated_at` or `participant_edited_at`).
 * - Graceful fallback: if `public.organizer_notes` migration is pending (`42P01`), updates
 *   `public.wishlists.organizer_note` directly for participants who have a wishlist (without
 *   touching `participant_edited_at`).
 */
export async function saveOrganizerNoteAction(
  input: SaveOrganizerNoteInput
): Promise<
  | { success: true; organizerNote: string | null }
  | { success: false; code: 'UNAUTHORIZED' | 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'DATABASE_ERROR' | 'NO_WISHLIST_FOUND'; message: string }
> {
  // Authorization Boundary Check
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Unauthorized. An active organizer session is required.' };
  }

  // Validation
  if (!input.participantId || typeof input.participantId !== 'string' || !VALID_PARTICIPANT_IDS.has(input.participantId.trim())) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  const cleanParticipantId = input.participantId.trim();
  const noteValidation = validateOrganizerNoteInput(input.note);
  if (!noteValidation.valid) {
    return { success: false, code: 'VALIDATION_ERROR', message: noteValidation.message };
  }
  const note = noteValidation.normalizedNote;

  if (!isSupabaseServerConfigured) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database credentials not configured.' };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return { success: false, code: 'UNCONFIGURED', message: 'Database client could not be initialized.' };
  }

  try {
    const now = new Date().toISOString();

    // Primary persistence: participant-level private `public.organizer_notes` table
    const { data: savedNoteRow, error: noteTableError } = await client
      .from('organizer_notes')
      .upsert(
        {
          participant_id: cleanParticipantId,
          note,
          updated_at: now,
        },
        { onConflict: 'participant_id' }
      )
      .select('participant_id, note')
      .single();

    if (!noteTableError && savedNoteRow) {
      revalidatePath('/');
      return { success: true, organizerNote: savedNoteRow.note ?? null };
    }

    // If the dedicated table exists but failed for another reason, surface the error
    if (noteTableError && noteTableError.code !== '42P01') {
      console.error('[Organizer Action Error] Failed to upsert organizer_notes:', noteTableError.message);
      return { success: false, code: 'DATABASE_ERROR', message: 'Failed to save organizer note.' };
    }

    // Graceful fallback when `public.organizer_notes` migration has not yet been applied:
    // Only update organizer_note on `wishlists`; never touch `participant_edited_at`.
    const { data: updatedRows, error } = await client
      .from('wishlists')
      .update({
        organizer_note: note,
      })
      .eq('participant_id', cleanParticipantId)
      .select('id, participant_id');

    if (error) {
      console.error('[Organizer Action Error] Failed to update wishlist organizer_note:', error.message);
      return { success: false, code: 'DATABASE_ERROR', message: 'Failed to update organizer note.' };
    }

    if (!updatedRows || updatedRows.length === 0) {
      return {
        success: false,
        code: 'NO_WISHLIST_FOUND',
        message: 'To save notes for participants without a wishlist, please apply the latest organizer_notes migration in Supabase.',
      };
    }

    revalidatePath('/');
    return { success: true, organizerNote: note };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Organizer Action Error] Unexpected note error:', msg);
    return { success: false, code: 'DATABASE_ERROR', message: 'An unexpected database error occurred.' };
  }
}

/**
 * Server Action: Permanently force-deletes a participant's submitted wishlist.
 * STRICTLY PROTECTED: Only authenticated organizers can execute this action.
 *
 * Safety guarantees:
 * - Deletes ONLY from the `wishlists` table; never deletes the participant, family group, or fulfillment record.
 * - Targets the specific participantId and optional expectedWishlistId.
 * - Revalidates all cache paths upon confirmed database deletion.
 */
export async function forceDeleteWishlistAction(
  input: ForceDeleteWishlistInput
): Promise<ForceDeleteWishlistResult> {
  // 1. Authorization Boundary Check (Validate active organizer session on the server)
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return {
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized. An active organizer session is required to delete wishlists.',
    };
  }

  // 2. Validate participant identifier format against the official 31-member roster set
  if (!input.participantId || typeof input.participantId !== 'string') {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Participant identifier is required.',
    };
  }

  const cleanParticipantId = input.participantId.trim();
  if (!VALID_PARTICIPANT_IDS.has(cleanParticipantId)) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid participant identifier. You must be on the official 2026 family roster.',
    };
  }

  // 3. Supabase configuration verification
  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Supabase database credentials are not configured in this environment.',
      isMockFallback: true,
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Server database client could not be initialized.',
      isMockFallback: true,
    };
  }

  try {
    // 4. Verify participant existence in database
    const { data: participantRecord, error: pError } = await client
      .from('participants')
      .select('id, name, family_group_id, family_groups(name)')
      .eq('id', cleanParticipantId)
      .maybeSingle();

    if (pError) {
      console.error('[Organizer Action Error] Failed to resolve participant for deletion:', pError.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not verify participant in database. Please try again.',
      };
    }

    if (!participantRecord) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: `Participant "${cleanParticipantId}" does not exist in the database roster.`,
      };
    }

    // 5. Atomic Deletion strictly targeting wishlists table
    let deleteQuery = client
      .from('wishlists')
      .delete()
      .eq('participant_id', cleanParticipantId);

    if (input.expectedWishlistId && input.expectedWishlistId.trim()) {
      deleteQuery = deleteQuery.eq('id', input.expectedWishlistId.trim());
    }

    const { data: deletedRows, error: deleteError } = await deleteQuery
      .select('id, participant_id, gift_name, image_url');

    if (deleteError) {
      console.error('[Organizer Action Error] Failed to delete wishlist:', deleteError.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Database deletion failed: ' + deleteError.message,
      };
    }

    if (!deletedRows || deletedRows.length === 0) {
      return {
        success: false,
        code: 'NOT_FOUND',
        message: `No active wishlist found for ${participantRecord.name}, or it has already been deleted.`,
      };
    }

    // 6. Clean up stored image if one was attached (after confirmed DB deletion)
    if (deletedRows[0]?.image_url) {
      try {
        await deleteWishlistImageFromStorage(deletedRows[0].image_url, cleanParticipantId);
      } catch (cleanErr) {
        console.error('[Organizer Action Error] Failed to cleanup image from storage:', cleanErr);
      }
    }

    // 7. Revalidate cache on confirmed deletion
    revalidatePath('/');

    // 8. Trigger non-blocking DELETE email notification strictly after confirmed DB deletion
    const deletedParticipantGroup = Array.isArray(participantRecord.family_groups)
      ? participantRecord.family_groups[0]
      : participantRecord.family_groups;
    const participantFamilyGroupName =
      deletedParticipantGroup?.name ||
      FAMILY_GROUPS.find((g) => g.id === participantRecord.family_group_id)?.name ||
      participantRecord.family_group_id;

    scheduleWishlistNotification({
      action: 'DELETED',
      participantName: participantRecord.name,
      familyGroupName: participantFamilyGroupName,
      occurredAtIso: new Date().toISOString(),
      eventId: `wishlist-deleted:${deletedRows[0].id}`,
    });

    return {
      success: true,
      message: `Wishlist for ${participantRecord.name} was permanently deleted.`,
      deletedWishlistId: deletedRows[0].id,
      participantId: cleanParticipantId,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Organizer Action Error] Unexpected failure in forceDeleteWishlistAction:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'An unexpected database error occurred while deleting the wishlist.',
    };
  }
}
