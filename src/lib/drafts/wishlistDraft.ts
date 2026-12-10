import { Participant, WishlistItem } from '../../types';
import { FIELD_LIMITS, isNA, validateQuantity, validateUnitPrice } from '../utils/validation';

export interface WishlistDraftFields {
  giftName: string;
  unitPriceInput: string;
  quantity: number;
  isSurprise: boolean;
  specifications: string;
  procurementSource: string;
  notes: string;
  agreedToRules: boolean;
  lastStep: number;
  baseWishlistId?: string | null;
}

export interface WishlistDraftRecord extends WishlistDraftFields {
  participantId: string;
  updatedAt: string;
  /** True when the latest changes have been confirmed saved on the server; false if only local backup exists. */
  syncedToServer?: boolean;
}

const LOCAL_DRAFT_PREFIX = 'mm2026_wishlist_draft_v1:';
const LAST_DRAFT_PARTICIPANT_KEY = 'mm2026_last_draft_participant_v1';

export const DRAFT_STEP_LABELS: Record<number, string> = {
  1: 'Step 1: Gift Item',
  2: 'Step 2: Gift Details',
  3: 'Step 3: Where to Buy',
  4: 'Step 4: Item Price',
  5: 'Step 5: Quantity',
  6: 'Step 6: Additional Requests',
  7: 'Final Review & Submit',
};

/**
 * Safely normalizes and bounds partial/in-progress draft fields so incomplete
 * user input is faithfully preserved without failing strict final-submission rules.
 */
export function sanitizeDraftFields(input: Partial<WishlistDraftFields>): WishlistDraftFields {
  const isSurprise = Boolean(input.isSurprise);
  const rawGiftName = typeof input.giftName === 'string' ? input.giftName : '';
  const giftName = (isSurprise ? 'Kahit ano' : rawGiftName).slice(0, FIELD_LIMITS.GIFT_NAME_MAX);

  const rawPrice =
    typeof input.unitPriceInput === 'string'
      ? input.unitPriceInput
      : isSurprise
        ? '500'
        : '';
  const unitPriceInput = (isSurprise ? '500' : rawPrice).slice(0, 32);

  const parsedQty =
    typeof input.quantity === 'number' && Number.isFinite(input.quantity)
      ? Math.round(input.quantity)
      : 1;
  const quantity = isSurprise ? 1 : Math.min(10, Math.max(1, parsedQty));

  const specifications = isSurprise
    ? ''
    : (typeof input.specifications === 'string' ? input.specifications : '').slice(
        0,
        FIELD_LIMITS.SPECIFICATIONS_MAX
      );

  const procurementSource = isSurprise
    ? ''
    : (typeof input.procurementSource === 'string' ? input.procurementSource : '').slice(
        0,
        FIELD_LIMITS.PROCUREMENT_SOURCE_MAX
      );

  const notes = (typeof input.notes === 'string' ? input.notes : '').slice(
    0,
    FIELD_LIMITS.NOTES_MAX
  );

  const parsedStep =
    typeof input.lastStep === 'number' && Number.isFinite(input.lastStep)
      ? Math.round(input.lastStep)
      : 1;
  const lastStep = Math.min(7, Math.max(1, parsedStep));

  const baseWishlistId =
    typeof input.baseWishlistId === 'string' && input.baseWishlistId.trim().length > 0
      ? input.baseWishlistId.trim()
      : null;

  return {
    giftName,
    unitPriceInput,
    quantity,
    isSurprise,
    specifications,
    procurementSource,
    notes,
    agreedToRules: Boolean(input.agreedToRules),
    lastStep,
    baseWishlistId,
  };
}

/**
 * Computes the next relevant step (1..7) where a participant should continue
 * based on their saved draft progress.
 */
export function computeNextRelevantStep(draft: WishlistDraftFields): number {
  const giftValid = draft.isSurprise
    ? draft.giftName.trim().toLowerCase() === 'kahit ano'
    : draft.giftName.trim().length >= 3 && draft.giftName.trim().length <= FIELD_LIMITS.GIFT_NAME_MAX;
  if (!giftValid) return 1;

  if (!draft.isSurprise) {
    const specsTrimmed = draft.specifications.trim();
    const specsValid =
      (specsTrimmed.length >= 3 || isNA(specsTrimmed)) &&
      specsTrimmed.length <= FIELD_LIMITS.SPECIFICATIONS_MAX;
    if (!specsValid) return 2;

    const procTrimmed = draft.procurementSource.trim();
    const procValid =
      (procTrimmed.length >= 3 || isNA(procTrimmed)) &&
      procTrimmed.length <= FIELD_LIMITS.PROCUREMENT_SOURCE_MAX;
    if (!procValid) return 3;

    const priceVal = validateUnitPrice(draft.unitPriceInput);
    if (!priceVal.isValid) return 4;

    const qtyVal = validateQuantity(draft.quantity);
    if (!qtyVal.isValid) return 5;
  }

  const notesTrimmed = draft.notes.trim();
  const notesValid =
    notesTrimmed.length > 0 &&
    (notesTrimmed.length >= 3 || isNA(notesTrimmed)) &&
    notesTrimmed.length <= FIELD_LIMITS.NOTES_MAX;
  if (!notesValid) return 6;

  return 7;
}

/**
 * Returns true if the draft has meaningful user progress compared to the initial
 * baseline (an empty form for new submissions, or the existing published wishlist for edits).
 */
export function hasMeaningfulDraftChanges(
  draft: WishlistDraftFields,
  existing?: WishlistItem
): boolean {
  const baseSurprise = existing?.isSurprise ?? false;
  const baseGiftName = baseSurprise ? existing?.giftName || 'Kahit ano' : existing?.giftName ?? '';
  const basePrice = existing ? (existing.isSurprise ? '500' : existing.unitPrice.toString()) : '500';
  const baseQty = existing?.isSurprise ? 1 : (existing?.quantity ?? 1);
  const baseSpecs = existing ? (baseSurprise ? '' : (existing.specifications ?? 'N/A')) : '';
  const baseProc = existing ? (baseSurprise ? '' : (existing.procurementSource ?? 'N/A')) : '';
  const baseNotes = existing ? (existing.notes ?? 'N/A') : '';

  return (
    draft.giftName !== baseGiftName ||
    draft.unitPriceInput !== basePrice ||
    draft.quantity !== baseQty ||
    draft.isSurprise !== baseSurprise ||
    draft.specifications !== baseSpecs ||
    draft.procurementSource !== baseProc ||
    draft.notes !== baseNotes ||
    draft.agreedToRules !== false
  );
}

/**
 * Resolves the freshest valid draft between server storage and local browser recovery.
 * Guarantees a stale local backup never overwrites a newer server-side draft saved
 * from another device or session.
 */
export function chooseFresherDraft(
  serverDraft: WishlistDraftRecord | null,
  localDraft: WishlistDraftRecord | null
): { draft: WishlistDraftRecord | null; source: 'server' | 'local' | null; needsServerSync: boolean } {
  if (!serverDraft && !localDraft) {
    return { draft: null, source: null, needsServerSync: false };
  }
  if (serverDraft && !localDraft) {
    return { draft: serverDraft, source: 'server', needsServerSync: false };
  }
  if (!serverDraft && localDraft) {
    return { draft: localDraft, source: 'local', needsServerSync: !localDraft.syncedToServer };
  }

  const serverMs = Date.parse(serverDraft!.updatedAt) || 0;
  const localMs = Date.parse(localDraft!.updatedAt) || 0;

  // Prefer server draft on tie or when server is newer (cross-device authority)
  if (serverMs >= localMs) {
    return { draft: serverDraft!, source: 'server', needsServerSync: false };
  }

  // Local backup is genuinely newer (e.g. offline edit or tab closed before debounce finished)
  return {
    draft: localDraft!,
    source: 'local',
    needsServerSync: true,
  };
}

/**
 * Checks whether a saved draft is stale relative to a newer published wishlist save
 * (e.g., participant finished submitting from another device).
 */
export function isDraftSupersededByPublished(
  draft: WishlistDraftRecord,
  existing?: WishlistItem
): boolean {
  if (!existing) return false;
  const draftMs = Date.parse(draft.updatedAt);
  const publishedRef = existing.versionUpdatedAt || existing.updatedAt || existing.submittedAt;
  const publishedMs = Date.parse(publishedRef);
  if (Number.isNaN(draftMs) || Number.isNaN(publishedMs)) return false;
  // Allow a 1-second clock skew buffer
  return publishedMs > draftMs + 1000;
}

// =============================================================================
// Browser Local Recovery Helpers (Safe fallback for offline / accidental close)
// =============================================================================

export function readLocalDraft(participantId: string): WishlistDraftRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_DRAFT_PREFIX}${participantId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WishlistDraftRecord>;
    if (!parsed || parsed.participantId !== participantId || typeof parsed.updatedAt !== 'string') {
      return null;
    }
    return {
      ...sanitizeDraftFields(parsed),
      participantId,
      updatedAt: parsed.updatedAt,
      syncedToServer: Boolean(parsed.syncedToServer),
    };
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: WishlistDraftRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${LOCAL_DRAFT_PREFIX}${draft.participantId}`,
      JSON.stringify(draft)
    );
    window.localStorage.setItem(LAST_DRAFT_PARTICIPANT_KEY, draft.participantId);
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

export function clearLocalDraft(participantId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${LOCAL_DRAFT_PREFIX}${participantId}`);
    const lastId = window.localStorage.getItem(LAST_DRAFT_PARTICIPANT_KEY);
    if (lastId === participantId) {
      window.localStorage.removeItem(LAST_DRAFT_PARTICIPANT_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Finds the most recently saved valid local draft on this browser so returning
 * visitors can immediately see a "Welcome back! Continue where you left off." prompt.
 */
export function findMostRecentLocalDraft(
  participants: Participant[]
): { participant: Participant; draft: WishlistDraftRecord } | null {
  if (typeof window === 'undefined') return null;
  try {
    const participantMap = new Map(participants.map((p) => [p.id, p]));
    let best: { participant: Participant; draft: WishlistDraftRecord; ts: number } | null = null;

    // Prioritize the pointer if present, then scan any remaining local drafts
    const candidateIds = new Set<string>();
    const pointerId = window.localStorage.getItem(LAST_DRAFT_PARTICIPANT_KEY);
    if (pointerId) candidateIds.add(pointerId);

    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(LOCAL_DRAFT_PREFIX)) {
        candidateIds.add(key.slice(LOCAL_DRAFT_PREFIX.length));
      }
    }

    for (const id of candidateIds) {
      const participant = participantMap.get(id);
      if (!participant) continue;
      const draft = readLocalDraft(id);
      if (!draft) continue;

      if (
        isDraftSupersededByPublished(draft, participant.activeWishlist) ||
        !hasMeaningfulDraftChanges(draft, participant.activeWishlist)
      ) {
        clearLocalDraft(id);
        continue;
      }

      const ts = Date.parse(draft.updatedAt) || 0;
      if (!best || ts > best.ts) {
        best = { participant, draft, ts };
      }
    }

    return best ? { participant: best.participant, draft: best.draft } : null;
  } catch {
    return null;
  }
}
