'use server';

import { getSupabaseServerClient, isSupabaseServerConfigured } from '../../lib/supabase/server';
import { getWishlistEditingState } from '../../lib/constants/editing';
import {
  sanitizeDraftFields,
  WishlistDraftFields,
  WishlistDraftRecord,
} from '../../lib/drafts/wishlistDraft';

/**
 * Official 31 pre-registered participants across the 11 family groups.
 * Server Actions validate participant IDs before touching private draft storage.
 */
const VALID_PARTICIPANT_IDS = new Set([
  // GRP A: Mandaluyong
  'p-ryan', 'p-aries', 'p-maribel', 'p-arianne',
  // GRP B: Laguna
  'p-ian', 'p-arnel', 'p-edna', 'p-ira',
  // GRP C: Condo
  'p-aren', 'p-luisa',
  // GRP D: Aquino-Villanueva Family
  'p-john-mark', 'p-maine',
  // GRP E: Parañaque
  'p-almer', 'p-may',
  // GRP F: Macalinao-Garcia Family
  'p-iggy', 'p-diane', 'p-leah',
  // GRP G: Cainta
  'p-jun', 'p-tess', 'p-yha-nho', 'p-yhee-nha',
  // GRP H: Villanueva-Bacol
  'p-rj', 'p-yheen-yan', 'p-az',
  // GRP I: Egot-Villanueva Family
  'p-yhee-nho', 'p-jean', 'p-eon',
  // GRP J: Mandaluyong V2
  'p-marit', 'p-roel',
  // GRP K: Cuevas-Villanueva Family
  'p-lorenz', 'p-hazel',
]);

interface WishlistDraftDbRow {
  id: string;
  participant_id: string;
  gift_name: string;
  unit_price_input: string;
  quantity: number;
  is_surprise: boolean;
  specifications: string;
  procurement_source: string;
  notes: string;
  agreed_to_rules: boolean;
  last_step: number;
  base_wishlist_id: string | null;
  updated_at: string;
}

export type GetWishlistDraftResult =
  | {
      success: true;
      draft: WishlistDraftRecord | null;
      storageMode: 'supabase' | 'local_only';
    }
  | {
      success: false;
      code: 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'MIGRATION_PENDING' | 'DATABASE_ERROR';
      message: string;
    };

export type SaveWishlistDraftResult =
  | {
      success: true;
      draft: WishlistDraftRecord;
      storageMode: 'supabase';
    }
  | {
      success: false;
      code: 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'MIGRATION_PENDING' | 'DATABASE_ERROR';
      message: string;
    };

export type DeleteWishlistDraftResult =
  | {
      success: true;
      storageMode: 'supabase' | 'local_only';
    }
  | {
      success: false;
      code: 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'MIGRATION_PENDING' | 'DATABASE_ERROR';
      message: string;
    };

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message && error.message.includes('wishlist_drafts'))
  );
}

function mapRowToDraft(row: WishlistDraftDbRow): WishlistDraftRecord {
  const fields = sanitizeDraftFields({
    giftName: row.gift_name,
    unitPriceInput: row.unit_price_input,
    quantity: Number(row.quantity),
    isSurprise: Boolean(row.is_surprise),
    specifications: row.specifications,
    procurementSource: row.procurement_source,
    notes: row.notes,
    agreedToRules: Boolean(row.agreed_to_rules),
    lastStep: Number(row.last_step),
    baseWishlistId: row.base_wishlist_id,
  });

  return {
    ...fields,
    participantId: row.participant_id,
    updatedAt: row.updated_at,
    syncedToServer: true,
  };
}

/**
 * Server Action: Loads the private unfinished wishlist draft for a confirmed participant.
 *
 * Security & Privacy:
 * - Strictly scoped to a single validated participant_id (never enumerates drafts).
 * - Drafts live in private `public.wishlist_drafts` (RLS default-deny for anon).
 * - Never returns or modifies published wishlists.
 */
export async function getWishlistDraftAction(
  participantId: string
): Promise<GetWishlistDraftResult> {
  const editingState = getWishlistEditingState();
  if (editingState.isClosed) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: editingState.message,
    };
  }
  if (!participantId || typeof participantId !== 'string') {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Participant identifier is required.' };
  }
  const cleanId = participantId.trim();
  if (!VALID_PARTICIPANT_IDS.has(cleanId)) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  if (!isSupabaseServerConfigured) {
    return { success: true, draft: null, storageMode: 'local_only' };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return { success: true, draft: null, storageMode: 'local_only' };
  }

  try {
    const { data, error } = await client
      .from('wishlist_drafts')
      .select(
        'id, participant_id, gift_name, unit_price_input, quantity, is_surprise, specifications, procurement_source, notes, agreed_to_rules, last_step, base_wishlist_id, updated_at'
      )
      .eq('participant_id', cleanId)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return {
          success: false,
          code: 'MIGRATION_PENDING',
          message: 'Server draft storage is awaiting database setup. Progress is still saved on this device.',
        };
      }
      console.error('[Draft Action Error] Failed to load draft:', error.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not load your saved draft right now.',
      };
    }

    return {
      success: true,
      draft: data ? mapRowToDraft(data as WishlistDraftDbRow) : null,
      storageMode: 'supabase',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Draft Action Unexpected Error] Load draft:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'Could not load your saved draft right now.',
    };
  }
}

export interface SaveWishlistDraftInput extends Partial<WishlistDraftFields> {
  participantId: string;
}

/**
 * Server Action: Atomically upserts a participant's private unfinished wishlist draft.
 *
 * Guarantees:
 * - Writes ONLY to private `public.wishlist_drafts` (one row per participant via UNIQUE constraint).
 * - NEVER writes to `public.wishlists`, NEVER publishes to the public catalog, and
 *   NEVER triggers wishlist email notifications.
 */
export async function saveWishlistDraftAction(
  input: SaveWishlistDraftInput
): Promise<SaveWishlistDraftResult> {
  const editingState = getWishlistEditingState();
  if (editingState.isClosed) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: editingState.message,
    };
  }
  if (!input?.participantId || typeof input.participantId !== 'string') {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Participant identifier is required.' };
  }
  const cleanId = input.participantId.trim();
  if (!VALID_PARTICIPANT_IDS.has(cleanId)) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Server draft storage is not configured in this environment.',
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Server draft storage is not configured in this environment.',
    };
  }

  const sanitized = sanitizeDraftFields(input);
  const nowIso = new Date().toISOString();

  try {
    // Verify participant exists in authoritative roster table
    const { data: participantRow, error: pErr } = await client
      .from('participants')
      .select('id')
      .eq('id', cleanId)
      .maybeSingle();

    if (pErr || !participantRow) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Participant could not be verified on the official roster.',
      };
    }

    const { data, error } = await client
      .from('wishlist_drafts')
      .upsert(
        {
          participant_id: cleanId,
          gift_name: sanitized.giftName,
          unit_price_input: sanitized.unitPriceInput,
          quantity: sanitized.quantity,
          is_surprise: sanitized.isSurprise,
          specifications: sanitized.specifications,
          procurement_source: sanitized.procurementSource,
          notes: sanitized.notes,
          agreed_to_rules: sanitized.agreedToRules,
          last_step: sanitized.lastStep,
          base_wishlist_id: sanitized.baseWishlistId ?? null,
          updated_at: nowIso,
        },
        { onConflict: 'participant_id' }
      )
      .select(
        'id, participant_id, gift_name, unit_price_input, quantity, is_surprise, specifications, procurement_source, notes, agreed_to_rules, last_step, base_wishlist_id, updated_at'
      )
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return {
          success: false,
          code: 'MIGRATION_PENDING',
          message: 'Server draft storage is awaiting database setup.',
        };
      }
      console.error('[Draft Action Error] Failed to save draft:', error.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Unable to save. Please try again.',
      };
    }

    if (!data) {
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Unable to save. Please try again.',
      };
    }

    return {
      success: true,
      draft: mapRowToDraft(data as WishlistDraftDbRow),
      storageMode: 'supabase',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Draft Action Unexpected Error] Save draft:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'Unable to save. Please try again.',
    };
  }
}

/**
 * Server Action: Discards/clears a participant's private wishlist draft.
 * Strictly touches `public.wishlist_drafts` only; never modifies published wishlists.
 */
export async function deleteWishlistDraftAction(
  participantId: string
): Promise<DeleteWishlistDraftResult> {
  const editingState = getWishlistEditingState();
  if (editingState.isClosed) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: editingState.message,
    };
  }
  if (!participantId || typeof participantId !== 'string') {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Participant identifier is required.' };
  }
  const cleanId = participantId.trim();
  if (!VALID_PARTICIPANT_IDS.has(cleanId)) {
    return { success: false, code: 'VALIDATION_ERROR', message: 'Invalid participant identifier.' };
  }

  if (!isSupabaseServerConfigured) {
    return { success: true, storageMode: 'local_only' };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return { success: true, storageMode: 'local_only' };
  }

  try {
    const { error } = await client
      .from('wishlist_drafts')
      .delete()
      .eq('participant_id', cleanId);

    if (error) {
      if (isMissingTableError(error)) {
        return { success: true, storageMode: 'local_only' };
      }
      console.error('[Draft Action Error] Failed to discard draft:', error.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not discard saved draft right now.',
      };
    }

    return { success: true, storageMode: 'supabase' };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Draft Action Unexpected Error] Delete draft:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'Could not discard saved draft right now.',
    };
  }
}
