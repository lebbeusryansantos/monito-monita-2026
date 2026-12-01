import { formatPhilippineTimestamp } from '../constants/deadline';

export const CHRISTMAS_BUDGET_CAP = 500;
export const TRACKER_NOTES_MIN_LENGTH = 3;
export const TRACKER_NOTES_MAX_LENGTH = 1000;

export type FulfillmentStatusValue =
  | 'not_started'
  | 'will_arrive_soon'
  | 'fulfilled_received'
  | 'unable_to_fulfill'
  | 'cancelled'
  | 'other';

export type OrganizerOutcomeValue =
  | 'pending'
  | 'granted'
  | 'rejected'
  | 'partially_granted'
  | 'needs_followup'
  | 'not_applicable';

export interface StatusOption<T extends string> {
  value: T;
  label: string;
  shortLabel: string;
  description: string;
}

export const FULFILLMENT_STATUS_OPTIONS: readonly StatusOption<FulfillmentStatusValue>[] = [
  {
    value: 'not_started',
    label: 'Not Started',
    shortLabel: 'Not Started',
    description: 'Gift has not yet been purchased, delivered, or confirmed.',
  },
  {
    value: 'will_arrive_soon',
    label: 'Will Arrive Soon',
    shortLabel: 'Will Arrive Soon',
    description: 'Gift was ordered or arranged, but is not yet physically available.',
  },
  {
    value: 'fulfilled_received',
    label: 'Fulfilled / Received',
    shortLabel: 'Fulfilled / Received',
    description: 'Gift was successfully provided or received.',
  },
  {
    value: 'unable_to_fulfill',
    label: 'Unable to Fulfill',
    shortLabel: 'Unable to Fulfill',
    description: 'The picker cannot fulfill the requested gift.',
  },
  {
    value: 'cancelled',
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    description: 'Gift arrangement was cancelled.',
  },
  {
    value: 'other',
    label: 'Other',
    shortLabel: 'Other',
    description: 'Situation does not fit the other statuses.',
  },
] as const;

export const ORGANIZER_OUTCOME_OPTIONS: readonly StatusOption<OrganizerOutcomeValue>[] = [
  {
    value: 'pending',
    label: 'Pending',
    shortLabel: 'Pending',
    description: 'Awaiting Christmas Day outcome decision.',
  },
  {
    value: 'granted',
    label: 'Granted',
    shortLabel: 'Granted',
    description: 'Gift was successfully handed over and confirmed.',
  },
  {
    value: 'rejected',
    label: 'Rejected',
    shortLabel: 'Rejected',
    description: 'Request could not be granted.',
  },
  {
    value: 'partially_granted',
    label: 'Partially Granted',
    shortLabel: 'Partially Granted',
    description: 'Only part of the requested gift was provided.',
  },
  {
    value: 'needs_followup',
    label: 'Needs Follow-up',
    shortLabel: 'Needs Follow-up',
    description: 'Requires post-gathering follow-up by organizer.',
  },
  {
    value: 'not_applicable',
    label: 'Not Applicable',
    shortLabel: 'Not Applicable',
    description: 'Outcome does not apply to this record.',
  },
] as const;

const FULFILLMENT_VALUE_SET = new Set<string>(FULFILLMENT_STATUS_OPTIONS.map((o) => o.value));
const OUTCOME_VALUE_SET = new Set<string>(ORGANIZER_OUTCOME_OPTIONS.map((o) => o.value));

export function isValidFulfillmentStatus(value: unknown): value is FulfillmentStatusValue {
  return typeof value === 'string' && FULFILLMENT_VALUE_SET.has(value);
}

export function isValidOrganizerOutcome(value: unknown): value is OrganizerOutcomeValue {
  return typeof value === 'string' && OUTCOME_VALUE_SET.has(value);
}

export function getFulfillmentStatusLabel(value: FulfillmentStatusValue): string {
  return FULFILLMENT_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? 'Not Started';
}

export function getOrganizerOutcomeLabel(value: OrganizerOutcomeValue): string {
  return ORGANIZER_OUTCOME_OPTIONS.find((o) => o.value === value)?.label ?? 'Pending';
}

export interface TrackerRosterOption {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  groupCode: string;
}

export interface TrackerHistoryEntry {
  id: string;
  recipientId: string;
  previousPickerId: string | null;
  newPickerId: string | null;
  previousFulfillmentStatus: FulfillmentStatusValue | null;
  newFulfillmentStatus: FulfillmentStatusValue;
  previousOrganizerOutcome: OrganizerOutcomeValue | null;
  newOrganizerOutcome: OrganizerOutcomeValue;
  previousNotes: string | null;
  newNotes: string | null;
  actionSource: string;
  changedAt: string;
}

export interface ChristmasTrackingRecord {
  recipientId: string;
  recipientName: string;
  familyGroupId: string;
  familyGroupCode: string;
  familyGroupName: string;
  // Wishlist snapshot (null when participant has not submitted a wishlist)
  hasWishlist: boolean;
  wishlistId: string | null;
  giftName: string | null;
  specifications: string | null;
  procurementSource: string | null;
  imageUrl: string | null;
  isSurprise: boolean;
  unitPrice: number | null;
  quantity: number | null;
  totalCost: number | null;
  budget: number; // Always ₱500
  excess: number | null; // Existing rule: MAX(0, totalCost - 500) when submitted, null when unsubmitted
  // Organizer Christmas Day tracking fields
  pickerId: string | null;
  fulfillmentStatus: FulfillmentStatusValue;
  organizerOutcome: OrganizerOutcomeValue;
  notes: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ChristmasTrackerSummary {
  totalRecipients: number;
  assignedPickers: number;
  unassignedRecipients: number;
  pendingOutcomes: number;
  granted: number;
  rejected: number;
  partiallyGranted: number;
  needsFollowup: number;
  fulfilledReceived: number;
  willArriveSoon: number;
  unableToFulfill: number;
}

export interface NotesValidationResult {
  isValid: boolean;
  normalized: string | null;
  error?: string;
}

/**
 * Validates optional organizer tracking notes.
 * - Empty or whitespace-only is allowed (normalized to null).
 * - Non-empty notes must contain at least 3 characters after trimming whitespace.
 */
export function validateTrackerNotes(raw: string | null | undefined): NotesValidationResult {
  if (raw === null || raw === undefined) {
    return { isValid: true, normalized: null };
  }
  if (typeof raw !== 'string') {
    return { isValid: false, normalized: null, error: 'Notes must be plain text.' };
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { isValid: true, normalized: null };
  }

  if (trimmed.length < TRACKER_NOTES_MIN_LENGTH) {
    return {
      isValid: false,
      normalized: null,
      error: `Notes must be at least ${TRACKER_NOTES_MIN_LENGTH} characters (or leave empty).`,
    };
  }

  if (trimmed.length > TRACKER_NOTES_MAX_LENGTH) {
    return {
      isValid: false,
      normalized: null,
      error: `Notes must be ${TRACKER_NOTES_MAX_LENGTH} characters or less.`,
    };
  }

  return { isValid: true, normalized: trimmed };
}

/**
 * Reuses the exact established per-participant excess formula: MAX(0, totalCost - 500).
 */
export function computePerParticipantExcess(
  totalCost: number | null,
  rawDbExcess?: number | string | null
): number | null {
  if (totalCost === null || Number.isNaN(totalCost)) return null;
  const parsedDbExcess =
    rawDbExcess !== null && rawDbExcess !== undefined && !Number.isNaN(Number(rawDbExcess))
      ? Number(rawDbExcess)
      : null;
  const baseExcess =
    parsedDbExcess !== null
      ? parsedDbExcess
      : Math.round((totalCost - CHRISTMAS_BUDGET_CAP) * 100) / 100;
  return Math.max(0, baseExcess);
}

/**
 * Computes live dashboard summary statistics from saved tracking records.
 */
export function computeChristmasTrackerSummary(
  records: readonly ChristmasTrackingRecord[]
): ChristmasTrackerSummary {
  let assignedPickers = 0;
  let unassignedRecipients = 0;
  let pendingOutcomes = 0;
  let granted = 0;
  let rejected = 0;
  let partiallyGranted = 0;
  let needsFollowup = 0;
  let fulfilledReceived = 0;
  let willArriveSoon = 0;
  let unableToFulfill = 0;

  for (const r of records) {
    if (r.pickerId) assignedPickers++;
    else unassignedRecipients++;

    switch (r.organizerOutcome) {
      case 'pending':
        pendingOutcomes++;
        break;
      case 'granted':
        granted++;
        break;
      case 'rejected':
        rejected++;
        break;
      case 'partially_granted':
        partiallyGranted++;
        break;
      case 'needs_followup':
        needsFollowup++;
        break;
      default:
        break;
    }

    switch (r.fulfillmentStatus) {
      case 'fulfilled_received':
        fulfilledReceived++;
        break;
      case 'will_arrive_soon':
        willArriveSoon++;
        break;
      case 'unable_to_fulfill':
        unableToFulfill++;
        break;
      default:
        break;
    }
  }

  return {
    totalRecipients: records.length,
    assignedPickers,
    unassignedRecipients,
    pendingOutcomes,
    granted,
    rejected,
    partiallyGranted,
    needsFollowup,
    fulfilledReceived,
    willArriveSoon,
    unableToFulfill,
  };
}

export interface PickerWarnings {
  isSelfPick: boolean;
  duplicateRecipients: string[]; // Other recipient names assigned the same picker
}

/**
 * Computes non-blocking assignment warnings (self-picking & duplicate picker across recipients).
 */
export function getPickerWarnings(
  recipientId: string,
  pickerId: string | null,
  allAssignments: readonly { recipientId: string; recipientName: string; pickerId: string | null }[]
): PickerWarnings {
  if (!pickerId) {
    return { isSelfPick: false, duplicateRecipients: [] };
  }

  const isSelfPick = pickerId === recipientId;
  const duplicateRecipients = allAssignments
    .filter((entry) => entry.recipientId !== recipientId && entry.pickerId === pickerId)
    .map((entry) => entry.recipientName);

  return { isSelfPick, duplicateRecipients };
}

export type QuickActionId =
  | 'mark_received'
  | 'mark_arriving_soon'
  | 'unable_to_fulfill'
  | 'needs_followup'
  | 'reset_pending';

export interface QuickActionDefinition {
  id: QuickActionId;
  label: string;
  shortLabel: string;
  description: string;
  nextFulfillmentStatus?: FulfillmentStatusValue;
  nextOrganizerOutcome: OrganizerOutcomeValue;
}

export const CHRISTMAS_QUICK_ACTIONS: readonly QuickActionDefinition[] = [
  {
    id: 'mark_received',
    label: 'Mark Received',
    shortLabel: 'Received',
    description: 'Sets Fulfillment to Fulfilled / Received and Outcome to Granted.',
    nextFulfillmentStatus: 'fulfilled_received',
    nextOrganizerOutcome: 'granted',
  },
  {
    id: 'mark_arriving_soon',
    label: 'Mark Arriving Soon',
    shortLabel: 'Arriving Soon',
    description: 'Sets Fulfillment to Will Arrive Soon and Outcome to Pending.',
    nextFulfillmentStatus: 'will_arrive_soon',
    nextOrganizerOutcome: 'pending',
  },
  {
    id: 'unable_to_fulfill',
    label: 'Unable to Fulfill',
    shortLabel: 'Unable',
    description: 'Sets Fulfillment to Unable to Fulfill and Outcome to Needs Follow-up.',
    nextFulfillmentStatus: 'unable_to_fulfill',
    nextOrganizerOutcome: 'needs_followup',
  },
  {
    id: 'needs_followup',
    label: 'Needs Follow-up',
    shortLabel: 'Follow-up',
    description: 'Sets Outcome to Needs Follow-up without changing Fulfillment Status.',
    nextOrganizerOutcome: 'needs_followup',
  },
  {
    id: 'reset_pending',
    label: 'Reset to Pending',
    shortLabel: 'Reset Pending',
    description: 'Resets Outcome to Pending without changing Fulfillment Status.',
    nextOrganizerOutcome: 'pending',
  },
] as const;

/**
 * Determines whether a quick action would overwrite an existing non-default status/outcome,
 * triggering a confirmation dialog to protect against accidental taps during Christmas Day.
 */
export function quickActionNeedsConfirmation(
  currentFulfillment: FulfillmentStatusValue,
  currentOutcome: OrganizerOutcomeValue,
  action: QuickActionDefinition
): boolean {
  const overwritesFulfillment =
    action.nextFulfillmentStatus !== undefined &&
    currentFulfillment !== 'not_started' &&
    currentFulfillment !== action.nextFulfillmentStatus;

  const overwritesOutcome =
    currentOutcome !== 'pending' && currentOutcome !== action.nextOrganizerOutcome;

  return overwritesFulfillment || overwritesOutcome;
}

/**
 * Safely escapes a single CSV cell (including formula-injection neutralization for Excel).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize spreadsheet formula injection when opened in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a UTF-8 CSV export string (with BOM for Excel Philippine peso ₱ compatibility).
 */
export function buildChristmasTrackerCsv(
  records: readonly ChristmasTrackingRecord[],
  rosterById: ReadonlyMap<string, TrackerRosterOption>
): string {
  const headers = [
    'No.',
    'Recipient',
    'Family Group',
    'Wishlist Gift',
    'Specifications',
    'Unit Price (PHP)',
    'Quantity',
    'Total Cost (PHP)',
    'Budget (PHP)',
    'Excess (PHP)',
    'Picked By',
    'Fulfillment Status',
    'Organizer Outcome',
    'Organizer Notes',
    'Last Updated (PHT)',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  records.forEach((r, idx) => {
    const pickerName = r.pickerId ? rosterById.get(r.pickerId)?.name ?? r.pickerId : 'Unassigned';
    const row = [
      idx + 1,
      r.recipientName,
      r.familyGroupName,
      r.hasWishlist ? r.giftName ?? '' : 'Not Submitted',
      r.hasWishlist ? r.specifications ?? '' : '',
      r.unitPrice !== null ? r.unitPrice.toFixed(2) : '',
      r.quantity !== null ? r.quantity : '',
      r.totalCost !== null ? r.totalCost.toFixed(2) : '',
      r.budget.toFixed(2),
      r.excess !== null ? r.excess.toFixed(2) : '',
      pickerName,
      getFulfillmentStatusLabel(r.fulfillmentStatus),
      getOrganizerOutcomeLabel(r.organizerOutcome),
      r.notes || '',
      r.updatedAt ? formatPhilippineTimestamp(r.updatedAt) : 'Not yet updated',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  });

  // Prepend UTF-8 BOM so Excel opens ₱ and ñ cleanly
  return '\uFEFF' + lines.join('\r\n');
}
