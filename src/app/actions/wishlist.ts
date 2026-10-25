'use server';

import { revalidatePath } from 'next/cache';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../../lib/supabase/server';
import { WishlistItem } from '../../types';
import { isGeneralPreference, normalizeOptionalText } from '../../lib/utils/preference';

/**
 * The 29 official participants registered across the 11 family groups.
 * Used for pre-validation format check before resolving against the authoritative database.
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
  'p-iggy', 'p-diane',
  // GRP G: Cainta
  'p-jun', 'p-tess', 'p-yha-nho', 'p-yhee-nha',
  // GRP H: Villanueva-Bacol
  'p-rj', 'p-yheen-yan', 'p-az',
  // GRP I: Egot-Villanueva Family
  'p-yhee-nho', 'p-jean',
  // GRP J: Mandaluyong V2
  'p-marit', 'p-roel',
  // GRP K: Cuevas-Villanueva Family
  'p-lorenz', 'p-hazel'
]);

export interface SubmitWishlistInput {
  participantId: string;
  giftName: string;
  unitPrice: number;
  quantity: number;
  isSurprise?: boolean;
  specifications?: string;
  procurementSource?: string;
  imageUrl?: string;
  notes?: string;
  agreedToRules: boolean;
  confirmOverwrite?: boolean;
  expectedWishlistId?: string; // Required when confirmOverwrite is true for Optimistic Concurrency Control (OCC)
}

export interface ExistingWishlistSummary {
  id: string;
  giftName: string;
  unitPrice: number;
  quantity: number;
  totalCost: number;
  excess: number;
  submittedAt: string;
}

export type SubmitWishlistResult =
  | {
      success: true;
      item: WishlistItem;
      isOverwrite: boolean;
      message: string;
    }
  | {
      success: false;
      code: 'REQUIRES_OVERWRITE_CONFIRMATION';
      message: string;
      existingWishlist: ExistingWishlistSummary;
    }
  | {
      success: false;
      code: 'STALE_OVERWRITE_ATTEMPT';
      message: string;
      latestWishlist?: ExistingWishlistSummary;
    }
  | {
      success: false;
      code: 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'DATABASE_ERROR';
      message: string;
      isMockFallback?: boolean;
    };

interface SanitizedWishlistPayload {
  participantId: string;
  giftName: string;
  unitPrice: number;
  quantity: number;
  isSurprise: boolean;
  specifications?: string;
  procurementSource?: string;
  imageUrl?: string;
  notes?: string;
}

/**
 * Server-side validation and field allowlisting.
 *
 * Security & Integrity guarantees:
 * - Re-validates every field regardless of client-side validation.
 * - Strips any unauthorized fields (organizer_note, status, total_cost, excess, fulfillment).
 * - Enforces roster ID membership, string lengths, numeric ranges, and URL formats.
 * - Accepts and normalizes "N/A" for optional fields to null.
 *
 * Note on Identity Boundary:
 * Validating the participant ID against the official roster proves that the ID is valid
 * and registered, but DOES NOT cryptographically prove that the requester is that person.
 * Under the family honor system, this is an accidental-edit safeguard, not authenticated identity.
 */
function validateAndSanitize(
  input: SubmitWishlistInput
): { isValid: true; sanitized: SanitizedWishlistPayload } | { isValid: false; error: string } {
  // 1. Participant ID format verification against the official 29-member roster set
  if (!input.participantId || typeof input.participantId !== 'string') {
    return { isValid: false, error: 'Participant identifier is required.' };
  }
  const cleanId = input.participantId.trim();
  if (!VALID_PARTICIPANT_IDS.has(cleanId)) {
    return {
      isValid: false,
      error: 'Invalid participant identifier. You must be on the official 2026 family roster.',
    };
  }

  // 2. Rules Agreement Check
  if (input.agreedToRules !== true) {
    return {
      isValid: false,
      error: 'You must read and agree to the family gift exchange rules before submitting.',
    };
  }

  // 3. Gift Name Validation
  let candidateGiftName = input.giftName;
  if (!candidateGiftName || typeof candidateGiftName !== 'string' || !candidateGiftName.trim()) {
    if (input.isSurprise === true) {
      candidateGiftName = 'Surprise / Kahit Ano';
    } else {
      return { isValid: false, error: 'Gift item name is required.' };
    }
  }
  const trimmedGiftName = candidateGiftName.trim();
  if (trimmedGiftName.length > 150) {
    return { isValid: false, error: 'Gift item name must be 150 characters or less.' };
  }

  // 4. Unit Price Validation
  const price = Number(input.unitPrice);
  if (isNaN(price) || !isFinite(price) || price < 0) {
    return { isValid: false, error: 'Unit price must be a valid non-negative number.' };
  }
  if (price > 50000) {
    return { isValid: false, error: 'Unit price exceeds the maximum allowable threshold (₱50,000).' };
  }

  // 5. Quantity Validation
  const qty = Number(input.quantity);
  if (isNaN(qty) || !Number.isInteger(qty) || qty < 1) {
    return { isValid: false, error: 'Quantity must be a whole number of at least 1.' };
  }
  if (qty > 100) {
    return { isValid: false, error: 'Quantity cannot exceed 100 units.' };
  }

  // 6. Required Detail Fields Validation (Specifications, Procurement Source, Buyer Notes)
  // All three fields are required: users must enter actual information or "N/A" (any capitalization)
  if (!input.specifications || typeof input.specifications !== 'string' || !input.specifications.trim()) {
    return {
      isValid: false,
      error: 'Technical specifications are required. Enter specific details or "N/A" if you have no preference.',
    };
  }
  const rawSpecifications = input.specifications.trim();
  if (rawSpecifications.length > 500) {
    return { isValid: false, error: 'Specifications must be 500 characters or less.' };
  }
  const specifications = normalizeOptionalText(rawSpecifications);

  if (!input.procurementSource || typeof input.procurementSource !== 'string' || !input.procurementSource.trim()) {
    return {
      isValid: false,
      error: 'Procurement source is required. Enter a store, online link, or "N/A" if you have no preference.',
    };
  }
  const rawProcurementSource = input.procurementSource.trim();
  if (rawProcurementSource.length > 500) {
    return { isValid: false, error: 'Procurement source must be 500 characters or less.' };
  }
  const procurementSource = normalizeOptionalText(rawProcurementSource);

  if (!input.notes || typeof input.notes !== 'string' || !input.notes.trim()) {
    return {
      isValid: false,
      error: 'Additional notes for buyer are required. Enter special instructions or "N/A" if none.',
    };
  }
  const rawNotes = input.notes.trim();
  if (rawNotes.length > 1000) {
    return { isValid: false, error: 'Additional notes must be 1000 characters or less.' };
  }
  const notes = normalizeOptionalText(rawNotes);

  // 7. Image URL Validation (Optional / Clean legacy data)
  let validatedImageUrl: string | undefined = undefined;
  const rawImageUrl = normalizeOptionalText(input.imageUrl);
  if (rawImageUrl) {
    if (rawImageUrl.length > 1000) {
      return { isValid: false, error: 'Image URL must be 1000 characters or less.' };
    }
    try {
      const parsed = new URL(rawImageUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { isValid: false, error: 'Image URL must use http or https protocol.' };
      }
      validatedImageUrl = rawImageUrl;
    } catch {
      return { isValid: false, error: 'Visual reference image must be a valid web URL (e.g. https://...).' };
    }
  }

  return {
    isValid: true,
    sanitized: {
      participantId: cleanId,
      giftName: trimmedGiftName,
      unitPrice: Math.round(price * 100) / 100, // round to 2 decimals
      quantity: qty,
      isSurprise: Boolean(input.isSurprise),
      specifications: specifications || undefined,
      procurementSource: procurementSource || undefined,
      imageUrl: validatedImageUrl,
      notes: notes || undefined,
    },
  };
}

/**
 * Server Action: Submits or updates a participant's single active wishlist in Supabase PostgreSQL.
 *
 * Concurrency & Race-Condition Strategy:
 * 1. Initial Submissions (confirmOverwrite is false):
 *    - First inspects existing records. If found, returns REQUIRES_OVERWRITE_CONFIRMATION.
 *    - If no record was found, performs an atomic INSERT (not upsert). If a concurrent submission
 *      slipped in simultaneously, PostgreSQL's UNIQUE constraint (code 23505) safely catches it and
 *      converts it into an overwrite confirmation prompt rather than silently overwriting.
 * 2. Confirmed Replacements (confirmOverwrite is true):
 *    - Uses Optimistic Concurrency Control (OCC): requires expectedWishlistId from the confirmation modal.
 *    - Performs atomic UPDATE matching BOTH participant_id AND id = expectedWishlistId.
 *    - If 0 rows were updated, someone else modified or replaced the wishlist in the interim;
 *      the action halts and returns STALE_OVERWRITE_ATTEMPT.
 * 3. Authoritative Participant Verification:
 *    - Resolves the submitted participantId against the live database public.participants table.
 * 4. Stored Generated Formulas:
 *    - total_cost and excess are completely omitted from write payloads and calculated on disk.
 */
export async function submitWishlistAction(
  input: SubmitWishlistInput
): Promise<SubmitWishlistResult> {
  // Step 1: Validate payload and strip unallowed fields
  const validation = validateAndSanitize(input);
  if (!validation.isValid) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      message: validation.error,
    };
  }
  const { sanitized } = validation;

  // Step 2: Verify Supabase server configuration
  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message:
        'Supabase database credentials are not configured in this environment. Your submission can only be previewed in temporary in-memory state.',
      isMockFallback: true,
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Failed to initialize server-side database connection.',
      isMockFallback: true,
    };
  }

  try {
    // Step 3: Authoritative Database Participant Check
    // Verifies that the participant exists in the live PostgreSQL participants table
    const { data: authoritativeParticipant, error: pCheckError } = await client
      .from('participants')
      .select('id, name, family_group_id')
      .eq('id', sanitized.participantId)
      .maybeSingle();

    if (pCheckError) {
      console.error(
        '[Wishlist Action Error] Failed to resolve participant in database:',
        pCheckError.message
      );
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not verify participant in database. Please try again.',
      };
    }

    if (!authoritativeParticipant) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: `Participant "${sanitized.participantId}" does not exist in the authoritative database roster.`,
      };
    }

    // Step 4: Inspect Existing Wishlist Record
    const { data: existingWishlist, error: checkError } = await client
      .from('wishlists')
      .select('id, gift_name, is_surprise, specifications, procurement_source, image_url, notes, unit_price, quantity, total_cost, excess, submitted_at')
      .eq('participant_id', sanitized.participantId)
      .maybeSingle();

    if (checkError) {
      console.error(
        '[Wishlist Action Error] Failed to inspect existing record:',
        checkError.message
      );
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not verify existing wishlist state. Please try again.',
      };
    }

    const now = new Date().toISOString();

    // Stale item-specific detail clearing rule:
    // When changing from a specific item (e.g., "Toy car") to a general preference (e.g., "Kahit ano"),
    // clear stale item-specific details (specifications, procurement source, and image URL) in the database.
    // Preserve custom buyer notes (e.g., "Kahit ano, basta hindi assignment sa Christmas break.").
    const newIsGeneral = isGeneralPreference(sanitized.giftName, sanitized.isSurprise);

    // When saving a general preference (Kahit Ano / Surprise), clear stale item-specific details
    // (specifications, procurement source, and image URL) from the database completely.
    // Preserve custom buyer notes (e.g., "Kahit ano, basta hindi assignment sa Christmas break.").
    const finalSpecifications = newIsGeneral ? null : sanitized.specifications || null;
    const finalProcurementSource = newIsGeneral ? null : sanitized.procurementSource || null;
    const finalImageUrl = newIsGeneral ? null : sanitized.imageUrl || null;
    const finalNotes = sanitized.notes || null;

    // Step 5: Branch A - Unconfirmed Initial Submission
    if (input.confirmOverwrite !== true) {
      // 5A.1: If existing record already on record, halt and return confirmation summary
      if (existingWishlist) {
        return {
          success: false,
          code: 'REQUIRES_OVERWRITE_CONFIRMATION',
          message: `An active wishlist is already registered for ${authoritativeParticipant.name}.`,
          existingWishlist: {
            id: existingWishlist.id,
            giftName: existingWishlist.gift_name,
            unitPrice: Number(existingWishlist.unit_price),
            quantity: Number(existingWishlist.quantity),
            totalCost: Number(existingWishlist.total_cost),
            excess: Number(existingWishlist.excess),
            submittedAt: existingWishlist.submitted_at,
          },
        };
      }

      // 5A.2: Atomic INSERT for first submission (Race-condition safe)
      const recordToInsert = {
        participant_id: sanitized.participantId,
        gift_name: sanitized.giftName,
        unit_price: sanitized.unitPrice,
        quantity: sanitized.quantity,
        is_surprise: sanitized.isSurprise,
        specifications: finalSpecifications,
        procurement_source: finalProcurementSource,
        image_url: finalImageUrl,
        notes: finalNotes,
        status: 'approved',
        submitted_at: now,
        updated_at: now,
      };

      const { data: insertedRecord, error: insertError } = await client
        .from('wishlists')
        .insert(recordToInsert)
        .select(
          'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, is_surprise, specifications, procurement_source, image_url, notes, status, submitted_at'
        )
        .single();

      // Catch potential concurrent insert race condition (PostgreSQL UNIQUE constraint code 23505)
      if (insertError) {
        if (insertError.code === '23505') {
          // Re-fetch the freshly inserted competing record and return confirmation prompt
          const { data: competingRecord } = await client
            .from('wishlists')
            .select('id, gift_name, unit_price, quantity, total_cost, excess, submitted_at')
            .eq('participant_id', sanitized.participantId)
            .maybeSingle();

          return {
            success: false,
            code: 'REQUIRES_OVERWRITE_CONFIRMATION',
            message: `A wishlist was just recorded for ${authoritativeParticipant.name}. Please confirm if you wish to replace it.`,
            existingWishlist: competingRecord
              ? {
                  id: competingRecord.id,
                  giftName: competingRecord.gift_name,
                  unitPrice: Number(competingRecord.unit_price),
                  quantity: Number(competingRecord.quantity),
                  totalCost: Number(competingRecord.total_cost),
                  excess: Number(competingRecord.excess),
                  submittedAt: competingRecord.submitted_at,
                }
              : {
                  id: '',
                  giftName: 'Concurrent entry',
                  unitPrice: 0,
                  quantity: 1,
                  totalCost: 0,
                  excess: 0,
                  submittedAt: now,
                },
          };
        }

        console.error('[Wishlist Action Error] Insert failed:', insertError.message);
        return {
          success: false,
          code: 'DATABASE_ERROR',
          message: 'Database insert failed. Please check your connection and try again.',
        };
      }

      revalidatePath('/');

      return {
        success: true,
        item: {
          id: insertedRecord.id,
          participantId: insertedRecord.participant_id,
          giftName: insertedRecord.gift_name,
          unitPrice: Number(insertedRecord.unit_price),
          quantity: Number(insertedRecord.quantity),
          totalCost: Number(insertedRecord.total_cost),
          excess: Number(insertedRecord.excess),
          isSurprise: Boolean(insertedRecord.is_surprise),
          specifications: insertedRecord.specifications || undefined,
          procurementSource: insertedRecord.procurement_source || undefined,
          imageUrl: insertedRecord.image_url || undefined,
          notes: insertedRecord.notes || undefined,
          status: 'approved',
          submittedAt: insertedRecord.submitted_at,
        },
        isOverwrite: false,
        message: 'Your wishlist was successfully saved to the database and is live in the catalog!',
      };
    }

    // Step 6: Branch B - Confirmed Overwrite with Optimistic Concurrency Control (OCC)
    if (!input.expectedWishlistId) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Missing target wishlist version ID for confirmed overwrite.',
      };
    }

    const recordToUpdate = {
      gift_name: sanitized.giftName,
      unit_price: sanitized.unitPrice,
      quantity: sanitized.quantity,
      is_surprise: sanitized.isSurprise,
      specifications: finalSpecifications,
      procurement_source: finalProcurementSource,
      image_url: finalImageUrl,
      notes: finalNotes,
      status: 'approved',
      submitted_at: now,
      updated_at: now,
    };

    // Atomic conditional update: matches BOTH participant_id AND the specific expected id
    const { data: updatedRecord, error: updateError } = await client
      .from('wishlists')
      .update(recordToUpdate)
      .eq('participant_id', sanitized.participantId)
      .eq('id', input.expectedWishlistId)
      .select(
        'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, is_surprise, specifications, procurement_source, image_url, notes, status, submitted_at'
      )
      .maybeSingle();

    if (updateError) {
      console.error('[Wishlist Action Error] Update failed:', updateError.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Database update failed. Please try again.',
      };
    }

    // Stale Overwrite Detection: If 0 rows were updated, the record changed concurrently
    if (!updatedRecord) {
      const { data: latestRecord } = await client
        .from('wishlists')
        .select('id, gift_name, unit_price, quantity, total_cost, excess, submitted_at')
        .eq('participant_id', sanitized.participantId)
        .maybeSingle();

      return {
        success: false,
        code: 'STALE_OVERWRITE_ATTEMPT',
        message:
          'The wishlist was updated by another submission while you were confirming. Please review the updated version before replacing.',
        latestWishlist: latestRecord
          ? {
              id: latestRecord.id,
              giftName: latestRecord.gift_name,
              unitPrice: Number(latestRecord.unit_price),
              quantity: Number(latestRecord.quantity),
              totalCost: Number(latestRecord.total_cost),
              excess: Number(latestRecord.excess),
              submittedAt: latestRecord.submitted_at,
            }
          : undefined,
      };
    }

    revalidatePath('/');

    return {
      success: true,
      item: {
        id: updatedRecord.id,
        participantId: updatedRecord.participant_id,
        giftName: updatedRecord.gift_name,
        unitPrice: Number(updatedRecord.unit_price),
        quantity: Number(updatedRecord.quantity),
        totalCost: Number(updatedRecord.total_cost),
        excess: Number(updatedRecord.excess),
        isSurprise: Boolean(updatedRecord.is_surprise),
        specifications: updatedRecord.specifications || undefined,
        procurementSource: updatedRecord.procurement_source || undefined,
        imageUrl: updatedRecord.image_url || undefined,
        notes: updatedRecord.notes || undefined,
        status: 'approved',
        submittedAt: updatedRecord.submitted_at,
      },
      isOverwrite: true,
      message: 'Your wishlist was successfully updated and saved to the database!',
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[Wishlist Action Unexpected Error]:', errorMsg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'An unexpected server error occurred while processing your wishlist.',
    };
  }
}
