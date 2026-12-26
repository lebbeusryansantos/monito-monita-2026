export type ExhibitGrantedKey =
  | 'granted'
  | 'partially_granted'
  | 'in_progress'
  | 'pending'
  | 'not_granted'
  | 'not_applicable';

/**
 * Strictly public-safe projection for a single participant in the Monito Monita 2026
 * Christmas Exhibit.
 *
 * Security & privacy invariants:
 * - Contains ONLY display fields required for the completed 2026 exhibit.
 * - NEVER contains internal record IDs, family group names/codes, organizer notes,
 *   private comments, drafts, emails, admin timestamps, or audit history entries.
 */
export interface PublicChristmasExhibitEntry {
  recipientName: string;
  pickedByName: string;
  hasRecordedPicker: boolean;
  giftName: string | null;
  giftDescription: string | null;
  unitPrice: number | null;
  quantity: number | null;
  totalPrice: number | null;
  excessAmount: number | null;
  giftGrantedKey: ExhibitGrantedKey;
  giftGrantedLabel: string;
  excessPaymentLabel: 'Paid';
}

export interface PublicChristmasExhibitData {
  generatedAtFormatted: string;
  dateStamp: string;
  totalParticipants: number;
  grantedCount: number;
  recordedPickerCount: number;
  entries: PublicChristmasExhibitEntry[];
  dataSource: 'supabase' | 'fallback';
}

export interface RawExhibitGroupOrderRow {
  id: string;
  code: string;
}

export interface RawExhibitParticipantRow {
  id: string;
  name: string;
  family_group_id: string;
  display_order: number;
}

/**
 * Minimal database column projection from `public.christmas_gift_tracking`.
 * Intentionally excludes `notes`, `created_at`, `updated_at`, and `id`.
 */
export interface RawExhibitTrackingRow {
  recipient_id: string;
  picker_id: string | null;
  fulfillment_status: string | null;
  organizer_outcome: string | null;
}

/**
 * Minimal approved public wishlist projection from `public.wishlists`.
 * Intentionally excludes `id`, `organizer_note`, `notes`, `submitted_at`,
 * `updated_at`, and `editor_acknowledgment`.
 */
export interface RawExhibitWishlistRow {
  participant_id: string;
  gift_name: string;
  specifications: string | null;
  unit_price: number | string;
  quantity: number | string;
  total_cost: number | string;
  excess: number | string | null;
  is_surprise: boolean;
}

export function cleanExhibitText(value: string | null | undefined): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\uFFFC\uFFFD\uFEFF\u200B-\u200D\u2060]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatExhibitPeso(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  const safe = Math.max(0, amount);
  return `₱${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatExhibitGiftLine(
  giftName: string | null,
  giftDescription: string | null
): string {
  const cleanName = cleanExhibitText(giftName);
  if (!cleanName) return 'Not Recorded';

  const cleanDesc = cleanExhibitText(giftDescription);
  if (
    !cleanDesc ||
    cleanDesc === '—' ||
    cleanDesc === '-' ||
    cleanDesc.toLowerCase() === cleanName.toLowerCase()
  ) {
    return cleanName;
  }

  return `${cleanName} — ${cleanDesc}`;
}

export function formatExhibitManilaTimestamp(date: Date = new Date()): {
  formatted: string;
  dateStamp: string;
} {
  const formatted =
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date) + ' PHT';

  const dateStamp = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  return { formatted, dateStamp };
}

/**
 * Derives a clear, unambiguous public "Gift Granted" status from the authoritative
 * tracker columns (`organizer_outcome` primary, `fulfillment_status` secondary when outcome is pending).
 * Never invents a Granted status if the database has not recorded fulfillment or granting.
 */
export function resolveExhibitGrantedStatus(
  rawOutcome: string | null | undefined,
  rawFulfillment: string | null | undefined
): { key: ExhibitGrantedKey; label: string } {
  const outcome = typeof rawOutcome === 'string' ? rawOutcome.trim() : 'pending';
  const fulfillment = typeof rawFulfillment === 'string' ? rawFulfillment.trim() : 'not_started';

  switch (outcome) {
    case 'granted':
      return { key: 'granted', label: 'Granted' };
    case 'partially_granted':
      return { key: 'partially_granted', label: 'Partially Granted' };
    case 'rejected':
      return { key: 'not_granted', label: 'Not Granted' };
    case 'needs_followup':
      return { key: 'pending', label: 'Pending Follow-up' };
    case 'not_applicable':
      return { key: 'not_applicable', label: 'Not Applicable' };
    case 'pending':
    default:
      if (fulfillment === 'fulfilled_received') {
        return { key: 'granted', label: 'Granted' };
      }
      if (fulfillment === 'will_arrive_soon') {
        return { key: 'in_progress', label: 'Arriving Soon' };
      }
      if (fulfillment === 'unable_to_fulfill' || fulfillment === 'cancelled') {
        return { key: 'not_granted', label: 'Not Granted' };
      }
      return { key: 'pending', label: 'Pending' };
  }
}

function parseFiniteNonNegative(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const parsed = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, parsed);
}

/**
 * Pure projection transforming minimal DB rows into the strictly public exhibit payload.
 * Strips all IDs, family group identifiers, and administrative metadata.
 */
export function projectPublicChristmasExhibit(params: {
  groups: readonly RawExhibitGroupOrderRow[];
  participants: readonly RawExhibitParticipantRow[];
  trackingRows: readonly RawExhibitTrackingRow[];
  wishlistRows?: readonly RawExhibitWishlistRow[];
  dataSource: 'supabase' | 'fallback';
  now?: Date;
}): PublicChristmasExhibitData {
  const { formatted, dateStamp } = formatExhibitManilaTimestamp(params.now);

  const groupCodeById = new Map<string, string>();
  for (const g of params.groups) {
    groupCodeById.set(g.id, g.code);
  }

  // Canonical roster order (matches the official 31-member roster without exposing group names)
  const sortedParticipants = [...params.participants].sort((a, b) => {
    const codeA = groupCodeById.get(a.family_group_id) || a.family_group_id;
    const codeB = groupCodeById.get(b.family_group_id) || b.family_group_id;
    const codeCmp = codeA.localeCompare(codeB);
    if (codeCmp !== 0) return codeCmp;
    if (a.display_order !== b.display_order) return a.display_order - b.display_order;
    return a.name.localeCompare(b.name);
  });

  const nameByParticipantId = new Map<string, string>();
  for (const p of sortedParticipants) {
    nameByParticipantId.set(p.id, p.name);
  }

  const trackingByRecipientId = new Map<string, RawExhibitTrackingRow>();
  for (const row of params.trackingRows) {
    trackingByRecipientId.set(row.recipient_id, row);
  }

  const wishlistByParticipantId = new Map<string, RawExhibitWishlistRow>();
  for (const row of params.wishlistRows || []) {
    wishlistByParticipantId.set(row.participant_id, row);
  }

  let grantedCount = 0;
  let recordedPickerCount = 0;

  const entries: PublicChristmasExhibitEntry[] = sortedParticipants.map((participant) => {
    const tracking = trackingByRecipientId.get(participant.id);
    const wishlist = wishlistByParticipantId.get(participant.id);

    const resolvedPickerName =
      tracking?.picker_id && nameByParticipantId.has(tracking.picker_id)
        ? nameByParticipantId.get(tracking.picker_id)!
        : null;

    const hasRecordedPicker = Boolean(resolvedPickerName);
    if (hasRecordedPicker) {
      recordedPickerCount += 1;
    }

    const grantedStatus = resolveExhibitGrantedStatus(
      tracking?.organizer_outcome,
      tracking?.fulfillment_status
    );
    if (grantedStatus.key === 'granted') {
      grantedCount += 1;
    }

    const rawGiftName = wishlist ? cleanExhibitText(wishlist.gift_name) : '';
    const giftName =
      rawGiftName.length > 0
        ? wishlist?.is_surprise && !rawGiftName.toLowerCase().includes('surprise')
          ? `${rawGiftName} (Surprise)`
          : rawGiftName
        : null;

    const rawSpec = wishlist ? cleanExhibitText(wishlist.specifications) : '';
    const giftDescription =
      rawSpec.length > 0 &&
      rawSpec !== '—' &&
      rawSpec !== '-' &&
      (!giftName || rawSpec.toLowerCase() !== giftName.toLowerCase())
        ? rawSpec
        : null;

    const unitPrice = wishlist ? parseFiniteNonNegative(wishlist.unit_price) : null;
    const rawQty = wishlist ? parseFiniteNonNegative(wishlist.quantity) : null;
    const quantity = rawQty !== null && rawQty >= 1 ? Math.floor(rawQty) : wishlist ? 1 : null;
    const dbTotal = wishlist ? parseFiniteNonNegative(wishlist.total_cost) : null;
    const totalPrice =
      dbTotal !== null
        ? dbTotal
        : unitPrice !== null && quantity !== null
        ? Math.round(unitPrice * quantity * 100) / 100
        : null;
    const dbExcess = wishlist ? parseFiniteNonNegative(wishlist.excess) : null;
    const excessAmount =
      dbExcess !== null
        ? dbExcess
        : totalPrice !== null
        ? Math.max(0, Math.round((totalPrice - 500) * 100) / 100)
        : null;

    return {
      recipientName: participant.name,
      pickedByName: resolvedPickerName ?? 'Not Recorded',
      hasRecordedPicker,
      giftName,
      giftDescription,
      unitPrice,
      quantity,
      totalPrice,
      excessAmount,
      giftGrantedKey: grantedStatus.key,
      giftGrantedLabel: grantedStatus.label,
      excessPaymentLabel: 'Paid',
    };
  });

  return {
    generatedAtFormatted: formatted,
    dateStamp,
    totalParticipants: entries.length,
    grantedCount,
    recordedPickerCount,
    entries,
    dataSource: params.dataSource,
  };
}
