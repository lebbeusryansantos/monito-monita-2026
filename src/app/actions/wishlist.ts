'use server';

import { revalidatePath } from 'next/cache';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../../lib/supabase/server';
import { WishlistItem } from '../../types';
import { isGeneralPreference, normalizeOptionalText } from '../../lib/utils/preference';
import { isSubmissionLate } from '../../lib/constants/deadline';
import { getWishlistEditingState } from '../../lib/constants/editing';
import { FAMILY_GROUPS } from '../../data/mockData';
import { scheduleWishlistNotification } from '../../lib/notifications/wishlistNotifications';
import {
  createSanitizedActivityEvent,
  FamilyActivityEvent,
} from '../../lib/activity/familyActivity';
import {
  setEditorAcknowledgment,
  getEditorAcknowledgment,
  StoredAcknowledgment,
} from '../../lib/data/acknowledgment';
import {
  validateAndProcessImage,
  validateTrustedWishlistImageUrl,
  uploadWishlistImageToStorage,
  deleteWishlistImageFromStorage,
} from '../../lib/storage/imageService';

/**
 * The 31 official participants registered across the 11 family groups.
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
  'p-lorenz', 'p-hazel'
]);

/**
 * Server Action: Records an editor acknowledgment ("self" or "behalf")
 * before permitting wishlist edits.
 *
 * Rules:
 * - No PIN/password required.
 * - Records acknowledgment type and server-authoritative timestamp.
 * - Stores in-memory and attempts audit table write if configured.
 * - Sequestered from public catalog queries.
 */
export async function recordEditAcknowledgmentAction(
  participantId: string,
  acknowledgmentType: 'self' | 'behalf'
): Promise<{ success: boolean; message?: string; acknowledgedAt?: string }> {
  const editingState = getWishlistEditingState();
  if (editingState.isClosed) {
    return { success: false, message: editingState.message };
  }
  if (!participantId || !VALID_PARTICIPANT_IDS.has(participantId.trim())) {
    return { success: false, message: 'Invalid participant identifier.' };
  }
  if (acknowledgmentType !== 'self' && acknowledgmentType !== 'behalf') {
    return { success: false, message: 'Invalid acknowledgment type.' };
  }

  const cleanId = participantId.trim();
  const now = new Date().toISOString();

  // Store in memory cache
  setEditorAcknowledgment(cleanId, {
    type: acknowledgmentType,
    acknowledgedAt: now,
  });

  // Persist in dedicated audit table when Supabase server client is available
  if (isSupabaseServerConfigured) {
    const client = getSupabaseServerClient();
    if (client) {
      try {
        const { error: ackInsertError } = await client
          .from('edit_acknowledgments')
          .insert({
            participant_id: cleanId,
            acknowledgment_type: acknowledgmentType,
            acknowledged_at: now,
          });
        if (ackInsertError) {
          console.error(
            '[Wishlist Action Warning] Failed to persist edit acknowledgment:',
            ackInsertError.message
          );
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[Wishlist Action Warning] Unexpected error persisting edit acknowledgment:', msg);
      }
    }
  }

  return { success: true, acknowledgedAt: now };
}

export interface SubmitWishlistInput {
  participantId: string;
  giftName: string;
  unitPrice: number;
  quantity: number;
  isSurprise?: boolean;
  specifications?: string;
  procurementSource?: string;
  imageUrl?: string;
  newlyUploadedImageUrl?: string; // Tracked so failed submissions can safely clean up only this operation's upload
  notes?: string;
  agreedToRules: boolean;
  confirmOverwrite?: boolean;
  expectedWishlistId?: string; // Required when confirmOverwrite is true for Optimistic Concurrency Control (OCC)
  expectedUpdatedAt?: string; // Expected DB updated_at token for OCC (used as fallback when participant_edited_at is absent)
  expectedParticipantEditedAt?: string | null; // Expected DB participant_edited_at token (null if unedited) for OCC
  editorAcknowledgment?: 'self' | 'behalf';
  editorAcknowledgedAt?: string;
}

export interface ExistingWishlistSummary {
  id: string;
  giftName: string;
  unitPrice: number;
  quantity: number;
  totalCost: number;
  excess: number;
  submittedAt: string;
  updatedAt?: string;
  participantEditedAt?: string | null;
}

export type SubmitWishlistResult =
  | {
      success: true;
      item: WishlistItem;
      isOverwrite: boolean;
      message: string;
      activityEvent?: FamilyActivityEvent;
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
      code: 'VALIDATION_ERROR' | 'UNCONFIGURED' | 'DATABASE_ERROR' | 'EDITING_CLOSED';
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

import {
  validateTextField,
  validateUnitPrice,
  validateQuantity,
  isNA,
  FIELD_LIMITS,
} from '../../lib/utils/validation';

/**
 * Server-side validation and field allowlisting.
 *
 * Security & Integrity guarantees:
 * - Re-validates every field independently of client-side validation.
 * - Strips any unauthorized fields (organizer_note, status, total_cost, excess, fulfillment).
 * - Enforces roster ID membership, string lengths, numeric ranges (price 1-9999.99, qty 1-10), and decimal limits.
 * - Enforces min 3 chars on required text fields and accepts/normalizes "N/A" to null.
 * - Enforces Kahit Ano rules: normalizes to "Kahit ano", nulls specifications & procurement.
 */
function validateAndSanitize(
  input: SubmitWishlistInput
): { isValid: true; sanitized: SanitizedWishlistPayload } | { isValid: false; error: string } {
  // 1. Participant ID format verification against official 31-member roster set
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

  // 3. Kahit Ano vs Specific Gift Detection
  const rawGiftName = typeof input.giftName === 'string' ? input.giftName.trim() : '';
  const hasGeneralTerm = isGeneralPreference(rawGiftName, false);
  const isSurpriseRequested = Boolean(input.isSurprise);

  // A submission is genuine Kahit Ano if:
  // - giftName is a general preference term ("kahit ano", "surprise", etc.), OR
  // - isSurprise is true AND (rawGiftName === '' || hasGeneralTerm || rawGiftName.toLowerCase() === 'kahit ano')
  // Specific items (e.g. "PlayStation 5") cannot bypass specifications simply by setting isSurprise=true.
  const isGenuineKahitAno =
    hasGeneralTerm ||
    (isSurpriseRequested && (!rawGiftName || hasGeneralTerm || rawGiftName.toLowerCase() === 'kahit ano'));

  let finalGiftName: string;
  let finalIsSurprise: boolean;
  let finalSpecifications: string | undefined = undefined;
  let finalProcurementSource: string | undefined = undefined;
  let finalNotes: string | undefined = undefined;
  let finalUnitPrice: number;
  let finalQuantity: number;

  if (isGenuineKahitAno) {
    finalGiftName = 'Kahit ano';
    finalIsSurprise = true;
    finalSpecifications = undefined;
    finalProcurementSource = undefined;
    // Kahit Ano pricing is fixed at ₱500 and quantity at 1 (subsidized in full with ₱0 excess)
    finalUnitPrice = 500;
    finalQuantity = 1;
  } else {
    // Specific Item Validation
    finalIsSurprise = false;

    // 3A. Gift Item Name
    const giftValidation = validateTextField(rawGiftName, {
      minLength: 3,
      maxLength: FIELD_LIMITS.GIFT_NAME_MAX,
      allowNA: false,
      fieldName: 'Gift item name',
    });
    if (!giftValidation.isValid) {
      return { isValid: false, error: giftValidation.error || 'Gift item name must be at least 3 characters.' };
    }
    finalGiftName = giftValidation.trimmed;

    // 3B. Technical Specifications (Required for specific gift, min 3 chars, N/A is valid)
    if (!input.specifications || typeof input.specifications !== 'string') {
      return {
        isValid: false,
        error: 'Technical specifications are required. Enter specific details or "N/A" if none.',
      };
    }
    const specsValidation = validateTextField(input.specifications, {
      minLength: 3,
      maxLength: FIELD_LIMITS.SPECIFICATIONS_MAX,
      allowNA: true,
      fieldName: 'Technical specifications',
    });
    if (!specsValidation.isValid) {
      return {
        isValid: false,
        error: specsValidation.error || 'Technical specifications must be at least 3 characters (or "N/A").',
      };
    }
    finalSpecifications = isNA(specsValidation.trimmed) ? undefined : specsValidation.trimmed;

    // 3C. Procurement Source (Required for specific gift, min 3 chars, N/A is valid)
    if (!input.procurementSource || typeof input.procurementSource !== 'string') {
      return {
        isValid: false,
        error: 'Procurement source is required. Enter store name, online link, or "N/A" if none.',
      };
    }
    const sourceValidation = validateTextField(input.procurementSource, {
      minLength: 3,
      maxLength: FIELD_LIMITS.PROCUREMENT_SOURCE_MAX,
      allowNA: true,
      fieldName: 'Procurement source',
    });
    if (!sourceValidation.isValid) {
      return {
        isValid: false,
        error: sourceValidation.error || 'Procurement source must be at least 3 characters (or "N/A").',
      };
    }
    finalProcurementSource = isNA(sourceValidation.trimmed) ? undefined : sourceValidation.trimmed;

    // 4. Unit Price Validation (Applies to regular gifts: min 1, max 9999.99, max 2 decimals)
    const priceValidation = validateUnitPrice(input.unitPrice);
    if (!priceValidation.isValid) {
      return { isValid: false, error: priceValidation.error || 'Please enter a valid price amount.' };
    }
    finalUnitPrice = priceValidation.parsedNumber;

    // 5. Quantity Validation (Applies to regular gifts: integer 1 to 10)
    const qtyValidation = validateQuantity(input.quantity);
    if (!qtyValidation.isValid) {
      return { isValid: false, error: qtyValidation.error || 'Please enter a valid quantity.' };
    }
    finalQuantity = qtyValidation.parsedNumber;
  }

  // 3D. Step 6: Additional Notes / Requests (ALWAYS required for all gifts including Kahit Ano)
  if (!input.notes || typeof input.notes !== 'string' || !input.notes.trim()) {
    return {
      isValid: false,
      error: 'Please fill this up.',
    };
  }
  const notesValidation = validateTextField(input.notes, {
    minLength: FIELD_LIMITS.NOTES_MIN,
    maxLength: FIELD_LIMITS.NOTES_MAX,
    allowNA: true,
    fieldName: 'Additional requests',
  });
  if (!notesValidation.isValid) {
    return {
      isValid: false,
      error: notesValidation.error || 'Enter at least 3 characters.',
    };
  }
  finalNotes = isNA(notesValidation.trimmed) ? undefined : notesValidation.trimmed;

  // 6. Image URL Validation (Optional for specific items, cleared for Kahit Ano)
  // Strictly restricted to this project's configured Supabase Storage `wishlist-images` bucket
  // and scoped to the active participant. Arbitrary external HTTP/HTTPS URLs are rejected.
  let validatedImageUrl: string | undefined = undefined;
  if (!isGenuineKahitAno && input.imageUrl && typeof input.imageUrl === 'string') {
    const rawImageUrl = input.imageUrl.trim();
    if (rawImageUrl.length > 0) {
      const trustedUrlCheck = validateTrustedWishlistImageUrl(rawImageUrl, cleanId);
      if (!trustedUrlCheck.isValid) {
        return {
          isValid: false,
          error: trustedUrlCheck.error,
        };
      }
      validatedImageUrl = trustedUrlCheck.normalizedUrl;
    }
  }

  return {
    isValid: true,
    sanitized: {
      participantId: cleanId,
      giftName: finalGiftName,
      unitPrice: finalUnitPrice,
      quantity: finalQuantity,
      isSurprise: finalIsSurprise,
      specifications: finalSpecifications,
      procurementSource: finalProcurementSource,
      imageUrl: validatedImageUrl,
      notes: finalNotes,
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
/**
 * Safely deletes a newly uploaded storage object if the wishlist submission did not persist it.
 *
 * Safety guards:
 * - Only operates on URLs passing strict trusted-origin + participant-path validation.
 * - Never deletes an image currently referenced by the participant's active wishlist in the DB.
 * - Non-blocking: logs cleanup failures without throwing or corrupting the caller result.
 */
async function cleanupUnusedUpload(
  participantId: string,
  candidateUrl: string | undefined,
  knownActiveImageUrl?: string | null
): Promise<void> {
  const cleanId = participantId?.trim();
  if (!cleanId || !candidateUrl || !VALID_PARTICIPANT_IDS.has(cleanId)) {
    return;
  }

  const urlCheck = validateTrustedWishlistImageUrl(candidateUrl, cleanId);
  if (!urlCheck.isValid) {
    return;
  }

  // Never delete if it matches the participant's active wishlist image
  if (knownActiveImageUrl && knownActiveImageUrl === urlCheck.normalizedUrl) {
    return;
  }

  // If caller has not loaded the active wishlist yet, verify against DB before deleting
  if (knownActiveImageUrl === undefined && isSupabaseServerConfigured) {
    const dbClient = getSupabaseServerClient();
    if (!dbClient) return;
    try {
      const { data: activeRow, error } = await dbClient
        .from('wishlists')
        .select('image_url')
        .eq('participant_id', cleanId)
        .maybeSingle();
      if (error || activeRow?.image_url === urlCheck.normalizedUrl) {
        return;
      }
    } catch {
      // Fail safe: if active DB state cannot be verified, skip deletion
      return;
    }
  }

  try {
    await deleteWishlistImageFromStorage(urlCheck.normalizedUrl, cleanId);
  } catch (err) {
    console.error('[Wishlist Action Error] Failed to cleanup unused uploaded image:', err);
  }
}

export async function submitWishlistAction(
  input: SubmitWishlistInput
): Promise<SubmitWishlistResult> {
  const candidateUploadUrl = input.newlyUploadedImageUrl;

  // Step 0: Server-side Editing Closure / Christmas Event Mode Guard
  // Cannot be bypassed by direct requests, URL parameters, or stale browser sessions.
  const editingState = getWishlistEditingState();
  if (editingState.isClosed) {
    if (candidateUploadUrl && typeof input.participantId === 'string') {
      await cleanupUnusedUpload(input.participantId, candidateUploadUrl);
    }
    return {
      success: false,
      code: 'EDITING_CLOSED',
      message: editingState.message,
    };
  }

  // Step 1: Validate payload and strip unallowed fields
  const validation = validateAndSanitize(input);
  if (!validation.isValid) {
    if (candidateUploadUrl && typeof input.participantId === 'string') {
      await cleanupUnusedUpload(input.participantId, candidateUploadUrl);
    }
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

  let knownActiveImageUrl: string | null | undefined = undefined;

  try {
    // Step 3: Authoritative Database Participant Check
    // Verifies that the participant exists in the live PostgreSQL participants table
    const { data: authoritativeParticipant, error: pCheckError } = await client
      .from('participants')
      .select('id, name, family_group_id, family_groups(name)')
      .eq('id', sanitized.participantId)
      .maybeSingle();

    if (pCheckError) {
      console.error(
        '[Wishlist Action Error] Failed to resolve participant in database:',
        pCheckError.message
      );
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not verify participant in database. Please try again.',
      };
    }

    if (!authoritativeParticipant) {
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl);
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: `Participant "${sanitized.participantId}" does not exist in the authoritative database roster.`,
      };
    }

    const joinedFamilyGroup = Array.isArray(authoritativeParticipant.family_groups)
      ? authoritativeParticipant.family_groups[0]
      : authoritativeParticipant.family_groups;
    const authoritativeFamilyGroupName =
      joinedFamilyGroup?.name ||
      FAMILY_GROUPS.find((g) => g.id === authoritativeParticipant.family_group_id)?.name ||
      authoritativeParticipant.family_group_id;

    // Step 4: Inspect Existing Wishlist Record (including version timestamps for OCC)
    interface ExistingWishlistDbRow {
      id: string;
      gift_name: string;
      is_surprise: boolean;
      specifications: string | null;
      procurement_source: string | null;
      image_url: string | null;
      notes: string | null;
      unit_price: number | string;
      quantity: number | string;
      total_cost: number | string;
      excess: number | string;
      submitted_at: string;
      updated_at: string;
      participant_edited_at?: string | null;
    }

    let existingWishlist: ExistingWishlistDbRow | null = null;
    let checkError: { message: string; code?: string } | null = null;
    let hasParticipantEditedCol = true;

    const existingCheckFull = await client
      .from('wishlists')
      .select(
        'id, gift_name, is_surprise, specifications, procurement_source, image_url, notes, unit_price, quantity, total_cost, excess, submitted_at, updated_at, participant_edited_at'
      )
      .eq('participant_id', sanitized.participantId)
      .maybeSingle();

    if (existingCheckFull.error && existingCheckFull.error.code === '42703') {
      hasParticipantEditedCol = false;
      const existingCheckLegacy = await client
        .from('wishlists')
        .select(
          'id, gift_name, is_surprise, specifications, procurement_source, image_url, notes, unit_price, quantity, total_cost, excess, submitted_at, updated_at'
        )
        .eq('participant_id', sanitized.participantId)
        .maybeSingle();
      existingWishlist = existingCheckLegacy.data as ExistingWishlistDbRow | null;
      checkError = existingCheckLegacy.error;
    } else {
      existingWishlist = existingCheckFull.data as ExistingWishlistDbRow | null;
      checkError = existingCheckFull.error;
    }

    if (checkError) {
      console.error(
        '[Wishlist Action Error] Failed to inspect existing record:',
        checkError.message
      );
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Could not verify existing wishlist state. Please try again.',
      };
    }

    knownActiveImageUrl = existingWishlist?.image_url ?? null;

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

    const validAcknowledgment: 'self' | 'behalf' | undefined =
      input.editorAcknowledgment === 'self' || input.editorAcknowledgment === 'behalf'
        ? input.editorAcknowledgment
        : undefined;
    const cachedAck = getEditorAcknowledgment(sanitized.participantId);
    const resolvedAcknowledgment = validAcknowledgment || cachedAck?.type;
    const resolvedAcknowledgedAt = resolvedAcknowledgment
      ? input.editorAcknowledgedAt || cachedAck?.acknowledgedAt || now
      : undefined;

    // Step 5: Branch A - Unconfirmed Initial Submission
    if (input.confirmOverwrite !== true) {
      // 5A.1: If existing record already on record, clean up any premature upload and return confirmation summary
      if (existingWishlist) {
        await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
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
            updatedAt: existingWishlist.updated_at,
            participantEditedAt: hasParticipantEditedCol
              ? (existingWishlist.participant_edited_at ?? null)
              : undefined,
          },
        };
      }

      // 5A.2: Atomic INSERT for first submission (Race-condition safe)
      // Note: participant_edited_at remains NULL on initial submissions so new wishlists never show EDITED.
      const baseInsertRecord = {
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

      const recordToInsert = resolvedAcknowledgment
        ? {
            ...baseInsertRecord,
            editor_acknowledgment: resolvedAcknowledgment,
            editor_acknowledged_at: resolvedAcknowledgedAt,
          }
        : baseInsertRecord;

      const insertSelectCols =
        'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, is_surprise, specifications, procurement_source, image_url, notes, status, submitted_at, updated_at';

      let { data: insertedRecord, error: insertError } = await client
        .from('wishlists')
        .insert(recordToInsert)
        .select(insertSelectCols)
        .maybeSingle();

      // Safe fallback if editor_acknowledgment columns are not yet present in an older schema
      if (insertError && insertError.code === '42703' && resolvedAcknowledgment) {
        const retryInsert = await client
          .from('wishlists')
          .insert(baseInsertRecord)
          .select(insertSelectCols)
          .maybeSingle();
        insertedRecord = retryInsert.data;
        insertError = retryInsert.error;
      }

      // Catch potential concurrent insert race condition (PostgreSQL UNIQUE constraint code 23505)
      if (insertError) {
        await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
        if (insertError.code === '23505') {
          // Re-fetch the freshly inserted competing record and return confirmation prompt
          const competingFull = await client
            .from('wishlists')
            .select(
              'id, gift_name, unit_price, quantity, total_cost, excess, submitted_at, updated_at, participant_edited_at'
            )
            .eq('participant_id', sanitized.participantId)
            .maybeSingle();

          let competingRecord = competingFull.data as ExistingWishlistDbRow | null;
          let competingHasEditedCol = true;
          if (competingFull.error && competingFull.error.code === '42703') {
            competingHasEditedCol = false;
            const competingLegacy = await client
              .from('wishlists')
              .select('id, gift_name, unit_price, quantity, total_cost, excess, submitted_at, updated_at')
              .eq('participant_id', sanitized.participantId)
              .maybeSingle();
            competingRecord = competingLegacy.data as ExistingWishlistDbRow | null;
          }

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
                  updatedAt: competingRecord.updated_at,
                  participantEditedAt: competingHasEditedCol
                    ? (competingRecord.participant_edited_at ?? null)
                    : undefined,
                }
              : {
                  id: '',
                  giftName: 'Concurrent entry',
                  unitPrice: 0,
                  quantity: 1,
                  totalCost: 0,
                  excess: 0,
                  submittedAt: now,
                  updatedAt: now,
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

      if (!insertedRecord) {
        await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
        return {
          success: false,
          code: 'DATABASE_ERROR',
          message: 'Database insert failed to return recorded wishlist. Please try again.',
        };
      }

      // Clear any private unfinished draft strictly after confirmed DB insert (non-blocking)
      try {
        await client.from('wishlist_drafts').delete().eq('participant_id', sanitized.participantId);
      } catch {
        // Ignore if draft does not exist or migration is pending
      }

      // Read back the atomically trigger-recorded submission event (or insert safely if trigger not yet installed)
      try {
        const { data: existingAct, error: actLookupError } = await client
          .from('family_activity_events')
          .select('id')
          .eq('participant_id', sanitized.participantId)
          .eq('action', 'submitted')
          .eq('occurred_at', insertedRecord.submitted_at)
          .maybeSingle();

        if (!actLookupError && !existingAct) {
          await client.from('family_activity_events').upsert(
            {
              participant_id: sanitized.participantId,
              participant_name: authoritativeParticipant.name,
              action: 'submitted',
              occurred_at: insertedRecord.submitted_at,
              edit_number: 0,
            },
            { onConflict: 'participant_id,action,occurred_at', ignoreDuplicates: true }
          );
        }
      } catch {
        // Non-blocking if activity events migration has not yet been applied
      }

      const submissionActivityEvent =
        createSanitizedActivityEvent({
          participantName: authoritativeParticipant.name,
          action: 'submitted',
          occurredAt: insertedRecord.submitted_at,
        }) ?? undefined;

      revalidatePath('/');

      // Trigger non-blocking ADD email notification strictly after confirmed DB insert
      scheduleWishlistNotification({
        action: 'ADDED',
        participantName: authoritativeParticipant.name,
        familyGroupName: authoritativeFamilyGroupName,
        occurredAtIso: insertedRecord.submitted_at,
        eventId: `wishlist-added:${insertedRecord.id}:${insertedRecord.submitted_at}`,
      });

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
          updatedAt: insertedRecord.submitted_at,
          versionUpdatedAt: insertedRecord.updated_at,
          versionEditedAt: hasParticipantEditedCol ? null : undefined,
          isLate: isSubmissionLate(insertedRecord.submitted_at),
          isEdited: false,
          isLateEdit: false,
          editorAcknowledgment: resolvedAcknowledgment,
          editorAcknowledgedAt: resolvedAcknowledgedAt,
        },
        isOverwrite: false,
        message: 'Your wishlist was successfully saved to the database and is live in the catalog!',
        activityEvent: submissionActivityEvent,
      };
    }

    // Step 6: Branch B - Confirmed Overwrite with Optimistic Concurrency Control (OCC)
    if (!input.expectedWishlistId) {
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Missing target wishlist version ID for confirmed overwrite.',
      };
    }

    const hasExpectedEditedToken = input.expectedParticipantEditedAt !== undefined;
    const expectedUpdatedAt =
      typeof input.expectedUpdatedAt === 'string' && input.expectedUpdatedAt.trim().length > 0
        ? input.expectedUpdatedAt.trim()
        : undefined;

    if (!hasExpectedEditedToken && !expectedUpdatedAt) {
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Missing wishlist version timestamp for confirmed overwrite. Please refresh and try again.',
      };
    }

    // Guarantee monotonically advancing edit timestamp even for back-to-back updates in the same ms
    let nextEditTimestamp = now;
    const referenceTimestamp =
      (typeof input.expectedParticipantEditedAt === 'string' && input.expectedParticipantEditedAt) ||
      expectedUpdatedAt;
    if (referenceTimestamp) {
      const refMs = Date.parse(referenceTimestamp);
      const nowMs = Date.parse(now);
      if (!Number.isNaN(refMs) && !Number.isNaN(nowMs) && nowMs <= refMs) {
        nextEditTimestamp = new Date(refMs + 1).toISOString();
      }
    }

    // IMPORTANT: Preserve original submission timestamp when an existing wishlist is edited.
    // If an on-time wishlist is edited after the deadline, do not classify it as late.
    // Set dedicated `participant_edited_at` so organizer-only note updates never trigger EDITED.
    const baseUpdateRecord = {
      gift_name: sanitized.giftName,
      unit_price: sanitized.unitPrice,
      quantity: sanitized.quantity,
      is_surprise: sanitized.isSurprise,
      specifications: finalSpecifications,
      procurement_source: finalProcurementSource,
      image_url: finalImageUrl,
      notes: finalNotes,
      status: 'approved',
      updated_at: nextEditTimestamp,
    };

    const ackUpdateFields = resolvedAcknowledgment
      ? {
          editor_acknowledgment: resolvedAcknowledgment,
          editor_acknowledged_at: resolvedAcknowledgedAt,
        }
      : {};

    const recordToUpdate = {
      ...baseUpdateRecord,
      ...ackUpdateFields,
      participant_edited_at: nextEditTimestamp,
    };

    const updateSelectColsBase =
      'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, is_surprise, specifications, procurement_source, image_url, notes, status, submitted_at, updated_at';
    const updateSelectColsWithEdited = `${updateSelectColsBase}, participant_edited_at`;

    interface UpdatedWishlistDbRow {
      id: string;
      participant_id: string;
      gift_name: string;
      unit_price: number | string;
      quantity: number | string;
      total_cost: number | string;
      excess: number | string;
      is_surprise: boolean;
      specifications: string | null;
      procurement_source: string | null;
      image_url: string | null;
      notes: string | null;
      status: string;
      submitted_at: string;
      updated_at: string;
      participant_edited_at?: string | null;
    }

    // Atomic conditional update: matches participant_id, expectedWishlistId, AND version timestamp.
    // Uses `participant_edited_at` when available (immune to organizer-only note edits) with `updated_at` fallback.
    let updatedRecord: UpdatedWishlistDbRow | null = null;
    let updateError: { message: string; code?: string } | null = null;
    let usedParticipantEditedOcc = false;

    if (hasParticipantEditedCol) {
      usedParticipantEditedOcc = true;
      let primaryQuery = client
        .from('wishlists')
        .update(recordToUpdate)
        .eq('participant_id', sanitized.participantId)
        .eq('id', input.expectedWishlistId);

      if (hasExpectedEditedToken) {
        primaryQuery =
          input.expectedParticipantEditedAt === null
            ? primaryQuery.is('participant_edited_at', null)
            : primaryQuery.eq('participant_edited_at', input.expectedParticipantEditedAt!);
      } else if (expectedUpdatedAt) {
        primaryQuery = primaryQuery.eq('updated_at', expectedUpdatedAt);
      }

      const primaryRes = await primaryQuery.select(updateSelectColsWithEdited).maybeSingle();
      updatedRecord = primaryRes.data as UpdatedWishlistDbRow | null;
      updateError = primaryRes.error;
    }

    // Safe fallback if `participant_edited_at` (or `editor_acknowledgment`) migration has not yet been applied
    if (!hasParticipantEditedCol || (updateError && updateError.code === '42703')) {
      usedParticipantEditedOcc = false;
      if (!expectedUpdatedAt) {
        await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
        return {
          success: false,
          code: 'VALIDATION_ERROR',
          message: 'Missing wishlist version timestamp for confirmed overwrite. Please refresh and try again.',
        };
      }

      const retryWithAck = await client
        .from('wishlists')
        .update({ ...baseUpdateRecord, ...ackUpdateFields })
        .eq('participant_id', sanitized.participantId)
        .eq('id', input.expectedWishlistId)
        .eq('updated_at', expectedUpdatedAt)
        .select(updateSelectColsBase)
        .maybeSingle();

      if (retryWithAck.error && retryWithAck.error.code === '42703' && resolvedAcknowledgment) {
        const retryBase = await client
          .from('wishlists')
          .update(baseUpdateRecord)
          .eq('participant_id', sanitized.participantId)
          .eq('id', input.expectedWishlistId)
          .eq('updated_at', expectedUpdatedAt)
          .select(updateSelectColsBase)
          .maybeSingle();
        updatedRecord = retryBase.data as UpdatedWishlistDbRow | null;
        updateError = retryBase.error;
      } else {
        updatedRecord = retryWithAck.data as UpdatedWishlistDbRow | null;
        updateError = retryWithAck.error;
      }
    }

    if (updateError) {
      console.error('[Wishlist Action Error] Update failed:', updateError.message);
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Database update failed. Please try again.',
      };
    }

    // Stale Overwrite Detection: If 0 rows were updated, the record was modified or removed concurrently.
    if (!updatedRecord) {
      await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
      const latestFull = await client
        .from('wishlists')
        .select(
          'id, gift_name, unit_price, quantity, total_cost, excess, submitted_at, updated_at, participant_edited_at'
        )
        .eq('participant_id', sanitized.participantId)
        .maybeSingle();

      let latestRecord = latestFull.data as ExistingWishlistDbRow | null;
      let latestHasEditedCol = true;
      if (latestFull.error && latestFull.error.code === '42703') {
        latestHasEditedCol = false;
        const latestLegacy = await client
          .from('wishlists')
          .select('id, gift_name, unit_price, quantity, total_cost, excess, submitted_at, updated_at')
          .eq('participant_id', sanitized.participantId)
          .maybeSingle();
        latestRecord = latestLegacy.data as ExistingWishlistDbRow | null;
      }

      return {
        success: false,
        code: 'STALE_OVERWRITE_ATTEMPT',
        message: latestRecord
          ? 'This wishlist was updated elsewhere while you were editing. Your changes were not saved so the newer version would not be overwritten. Please refresh the page to review the latest wishlist before making changes.'
          : 'This wishlist was removed or changed while you were editing. Please refresh the page before submitting again.',
        latestWishlist: latestRecord
          ? {
              id: latestRecord.id,
              giftName: latestRecord.gift_name,
              unitPrice: Number(latestRecord.unit_price),
              quantity: Number(latestRecord.quantity),
              totalCost: Number(latestRecord.total_cost),
              excess: Number(latestRecord.excess),
              submittedAt: latestRecord.submitted_at,
              updatedAt: latestRecord.updated_at,
              participantEditedAt: latestHasEditedCol
                ? (latestRecord.participant_edited_at ?? null)
                : undefined,
            }
          : undefined,
      };
    }

    // Clean up previous image from storage if it was replaced, removed, or cleared due to Kahit Ano
    if (existingWishlist && existingWishlist.image_url && existingWishlist.image_url !== finalImageUrl) {
      try {
        await deleteWishlistImageFromStorage(existingWishlist.image_url, sanitized.participantId);
      } catch (cleanErr) {
        console.error('[Wishlist Action Error] Failed to delete previous image from storage:', cleanErr);
      }
    }

    // Clear any private unfinished draft strictly after confirmed DB update (non-blocking)
    try {
      await client.from('wishlist_drafts').delete().eq('participant_id', sanitized.participantId);
    } catch {
      // Ignore if draft does not exist or migration is pending
    }

    revalidatePath('/');

    // Update in-memory fallback cache if acknowledgment was provided
    if (resolvedAcknowledgment && resolvedAcknowledgedAt) {
      setEditorAcknowledgment(sanitized.participantId, {
        type: resolvedAcknowledgment,
        acknowledgedAt: resolvedAcknowledgedAt,
      });
    }

    const returnedEditedAt =
      updatedRecord.participant_edited_at ?? nextEditTimestamp;

    // Read back the atomically trigger-recorded edit event (and its authoritative edit_number),
    // falling back to an idempotent upsert only if the table exists without the trigger.
    let recordedEditNumber: number | undefined = undefined;
    try {
      const { data: triggerRecorded, error: triggerLookupError } = await client
        .from('family_activity_events')
        .select('edit_number')
        .eq('participant_id', sanitized.participantId)
        .eq('action', 'edited')
        .eq('occurred_at', returnedEditedAt)
        .maybeSingle();

      if (!triggerLookupError && triggerRecorded) {
        if (typeof triggerRecorded.edit_number === 'number' && triggerRecorded.edit_number >= 1) {
          recordedEditNumber = triggerRecorded.edit_number;
        }
      } else if (!triggerLookupError) {
        const { count: priorEditCount, error: countError } = await client
          .from('family_activity_events')
          .select('id', { count: 'exact', head: true })
          .eq('participant_id', sanitized.participantId)
          .eq('action', 'edited');

        if (!countError) {
          const nextEditNumber = (priorEditCount ?? 0) + 1;
          const { error: actInsertError } = await client.from('family_activity_events').upsert(
            {
              participant_id: sanitized.participantId,
              participant_name: authoritativeParticipant.name,
              action: 'edited',
              occurred_at: returnedEditedAt,
              edit_number: nextEditNumber,
            },
            { onConflict: 'participant_id,action,occurred_at', ignoreDuplicates: true }
          );
          if (!actInsertError) {
            recordedEditNumber = nextEditNumber;
          }
        }
      }
    } catch {
      // Non-blocking if activity events migration has not yet been applied
    }

    const editActivityEvent =
      createSanitizedActivityEvent({
        participantName: authoritativeParticipant.name,
        action: 'edited',
        occurredAt: returnedEditedAt,
        editNumber: recordedEditNumber,
      }) ?? undefined;

    // Trigger non-blocking EDIT email notification strictly after confirmed DB update
    scheduleWishlistNotification({
      action: 'EDITED',
      participantName: authoritativeParticipant.name,
      familyGroupName: authoritativeFamilyGroupName,
      occurredAtIso: returnedEditedAt,
      eventId: `wishlist-edited:${updatedRecord.id}:${returnedEditedAt}`,
    });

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
        updatedAt: returnedEditedAt,
        versionUpdatedAt: updatedRecord.updated_at,
        versionEditedAt: usedParticipantEditedOcc
          ? (updatedRecord.participant_edited_at ?? nextEditTimestamp)
          : undefined,
        isLate: isSubmissionLate(updatedRecord.submitted_at),
        isEdited: true,
        isLateEdit: isSubmissionLate(returnedEditedAt),
        editorAcknowledgment: resolvedAcknowledgment,
        editorAcknowledgedAt: resolvedAcknowledgedAt,
      },
      isOverwrite: true,
      message: 'Your wishlist was successfully updated and saved to the database!',
      activityEvent: editActivityEvent,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[Wishlist Action Unexpected Error]:', errorMsg);
    await cleanupUnusedUpload(sanitized.participantId, candidateUploadUrl, knownActiveImageUrl);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'An unexpected server error occurred while processing your wishlist.',
    };
  }
}

export type UploadWishlistImageResult =
  | { success: true; imageUrl: string; storagePath: string }
  | { success: false; error: string };

/**
 * Server Action: Validates and uploads a single image for a participant's wishlist.
 *
 * Security & Integrity:
 * - Validates participantId against official 31-member roster.
 * - Rejects files exceeding 5 MB limit.
 * - Inspects actual magic bytes (rejects PDFs, SVGs, WebP, GIFs, etc. with descriptive messages).
 * - Decodes and re-encodes image using Sharp to strip malicious EXIF metadata (GPS, device info).
 * - Constrains dimensions to maximum 1600x1600.
 * - Stores with unpredictable UUID filename inside scoped participant folder.
 */
export async function uploadWishlistImageAction(
  formData: FormData
): Promise<UploadWishlistImageResult> {
  try {
    const editingState = getWishlistEditingState();
    if (editingState.isClosed) {
      return { success: false, error: editingState.message };
    }
    const participantId = formData.get('participantId');
    if (!participantId || typeof participantId !== 'string') {
      return { success: false, error: 'Participant identifier is required.' };
    }
    const cleanParticipantId = participantId.trim();
    if (!VALID_PARTICIPANT_IDS.has(cleanParticipantId)) {
      return { success: false, error: 'Invalid participant identifier.' };
    }

    const file = formData.get('file');
    const isFileLike = Boolean(
      file &&
        typeof file === 'object' &&
        'arrayBuffer' in file &&
        typeof (file as { arrayBuffer?: unknown }).arrayBuffer === 'function'
    );
    if (!isFileLike) {
      return { success: false, error: 'Please select an image file to upload.' };
    }

    const fileObj = file as unknown as { size?: number; arrayBuffer(): Promise<ArrayBuffer> };

    // Pre-check file size (5MB = 5 * 1024 * 1024 bytes)
    if (typeof fileObj.size === 'number' && fileObj.size > 5 * 1024 * 1024) {
      return { success: false, error: 'Image file size exceeds the 5 MB limit.' };
    }

    const arrayBuffer = await fileObj.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = await validateAndProcessImage(buffer);
    if (!validation.success) {
      return { success: false, error: validation.error || 'Invalid image file.' };
    }

    const upload = await uploadWishlistImageToStorage(cleanParticipantId, validation.processed);
    if (!upload.success) {
      return { success: false, error: upload.error || 'Failed to upload image to storage.' };
    }

    return {
      success: true,
      imageUrl: upload.imageUrl,
      storagePath: upload.storagePath,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Wishlist Action Error] Image upload failed:', msg);
    return { success: false, error: 'Failed to process and upload image.' };
  }
}
