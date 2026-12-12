import type { OrganizerAuditRecord } from '../../app/actions/organizer';

export type OrganizerStatusFilter =
  | 'all'
  | 'original'
  | 'edited'
  | 'on_time'
  | 'late'
  | 'late_and_edited';

export type OrganizerRosterSort =
  | 'default'
  | 'submitted_desc'
  | 'submitted_asc'
  | 'price_desc'
  | 'price_asc'
  | 'name_asc'
  | 'name_desc'
  | 'edited_desc'
  | 'edited_asc';

export interface OrganizerRosterFilters {
  searchQuery: string;
  groupId: string;
  submittedFrom: string; // YYYY-MM-DD (Asia/Manila)
  submittedTo: string;   // YYYY-MM-DD (Asia/Manila)
  minPrice: string;
  maxPrice: string;
  status: OrganizerStatusFilter;
}

export interface ActiveRosterFilterChip {
  key:
    | 'searchQuery'
    | 'groupId'
    | 'submittedFrom'
    | 'submittedTo'
    | 'minPrice'
    | 'maxPrice'
    | 'status'
    | 'sortBy';
  label: string;
}

export const DEFAULT_ROSTER_FILTERS: OrganizerRosterFilters = {
  searchQuery: '',
  groupId: 'all',
  submittedFrom: '',
  submittedTo: '',
  minPrice: '',
  maxPrice: '',
  status: 'all',
};

export const ROSTER_STATUS_OPTIONS: ReadonlyArray<{
  value: OrganizerStatusFilter;
  label: string;
}> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'original', label: 'Original (Unedited)' },
  { value: 'edited', label: 'Edited' },
  { value: 'on_time', label: 'On Time' },
  { value: 'late', label: 'Late' },
  { value: 'late_and_edited', label: 'Late & Edited' },
];

export const ROSTER_SORT_OPTIONS: ReadonlyArray<{
  value: OrganizerRosterSort;
  label: string;
}> = [
  { value: 'default', label: 'Default Roster Order (Family Group)' },
  { value: 'submitted_desc', label: 'Newest submission first' },
  { value: 'submitted_asc', label: 'Oldest submission first' },
  { value: 'price_desc', label: 'Gift price: highest to lowest' },
  { value: 'price_asc', label: 'Gift price: lowest to highest' },
  { value: 'name_asc', label: 'Participant name: A–Z' },
  { value: 'name_desc', label: 'Participant name: Z–A' },
  { value: 'edited_desc', label: 'Recently edited' },
  { value: 'edited_asc', label: 'Least recently edited' },
];

/**
 * Formats an ISO timestamp as YYYY-MM-DD in Philippine Time (Asia/Manila, UTC+8)
 * so date-range filters align accurately with official Philippine submission dates.
 */
export function toPhilippineDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
}

/**
 * Parses a timestamp ISO string to epoch milliseconds, returning null if missing or invalid.
 */
function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Parses an optional non-negative price string input (e.g. "500" or "529.50").
 * Returns null if blank or not a valid non-negative number.
 */
export function parsePriceFilterInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

/**
 * Resolves a record's real participant-edit timestamp without ever substituting submittedAt.
 * Returns null for unedited Original wishlists.
 */
export function getEffectiveEditedAt(record: OrganizerAuditRecord): string | null {
  const w = record.wishlist;
  if (!w || !w.isEdited) return null;
  if (w.editedAt) return w.editedAt;
  // Backward-compatible fallback if a record only populated updatedAt on an edited wishlist
  if (w.updatedAt && w.updatedAt !== w.submittedAt) return w.updatedAt;
  return null;
}

/**
 * Deterministic secondary comparison by participant name (A–Z), then participantId.
 */
function compareNameAsc(a: OrganizerAuditRecord, b: OrganizerAuditRecord): number {
  const nameCmp = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  if (nameCmp !== 0) return nameCmp;
  return a.participantId.localeCompare(b.participantId);
}

/**
 * Compares two optional numeric values (timestamps or prices) with NULLS LAST semantics
 * and deterministic participant-name tie-breaking.
 */
function compareNullableNumbers(
  aVal: number | null,
  bVal: number | null,
  direction: 'asc' | 'desc',
  a: OrganizerAuditRecord,
  b: OrganizerAuditRecord
): number {
  if (aVal === null && bVal === null) return compareNameAsc(a, b);
  if (aVal === null) return 1;
  if (bVal === null) return -1;
  if (aVal !== bVal) {
    return direction === 'asc' ? aVal - bVal : bVal - aVal;
  }
  return compareNameAsc(a, b);
}

/**
 * Pure, non-mutating organizer roster filter + deterministic sort pipeline.
 * Never mutates input records or any wishlist/timestamp values.
 */
export function filterAndSortOrganizerRoster(
  records: readonly OrganizerAuditRecord[],
  filters: OrganizerRosterFilters,
  sortBy: OrganizerRosterSort
): OrganizerAuditRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const fromDate = filters.submittedFrom.trim();
  const toDate = filters.submittedTo.trim();
  const minPrice = parsePriceFilterInput(filters.minPrice);
  const maxPrice = parsePriceFilterInput(filters.maxPrice);

  const filtered = records.filter((record) => {
    // 1. Family Group filter
    if (filters.groupId !== 'all' && record.groupId !== filters.groupId) {
      return false;
    }

    // 2. Participant name search (case-insensitive partial match)
    if (query && !record.name.toLowerCase().includes(query)) {
      return false;
    }

    const w = record.wishlist;

    // 3. Submission date range (strictly uses original submittedAt in Philippine Time)
    if (fromDate || toDate) {
      const submittedDateKey = toPhilippineDateKey(w?.submittedAt);
      if (!submittedDateKey) return false;
      if (fromDate && submittedDateKey < fromDate) return false;
      if (toDate && submittedDateKey > toDate) return false;
    }

    // 4. Gift price range (uses canonical wishlist totalCost = unitPrice * quantity)
    if (minPrice !== null || maxPrice !== null) {
      if (!w || !Number.isFinite(w.totalCost)) return false;
      if (minPrice !== null && w.totalCost < minPrice) return false;
      if (maxPrice !== null && w.totalCost > maxPrice) return false;
    }

    // 5. Submission status filter (meaningful statuses only: ORIGINAL, EDITED, ON TIME, LATE)
    if (filters.status !== 'all') {
      if (!w) return false;
      switch (filters.status) {
        case 'original':
          if (w.isEdited) return false;
          break;
        case 'edited':
          if (!w.isEdited) return false;
          break;
        case 'on_time':
          if (w.isLate) return false;
          break;
        case 'late':
          if (!w.isLate) return false;
          break;
        case 'late_and_edited':
          if (!w.isLate || !w.isEdited) return false;
          break;
      }
    }

    return true;
  });

  if (sortBy === 'default') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'submitted_desc':
        return compareNullableNumbers(
          parseTimestampMs(a.wishlist?.submittedAt),
          parseTimestampMs(b.wishlist?.submittedAt),
          'desc',
          a,
          b
        );
      case 'submitted_asc':
        return compareNullableNumbers(
          parseTimestampMs(a.wishlist?.submittedAt),
          parseTimestampMs(b.wishlist?.submittedAt),
          'asc',
          a,
          b
        );
      case 'price_desc':
        return compareNullableNumbers(
          a.wishlist ? a.wishlist.totalCost : null,
          b.wishlist ? b.wishlist.totalCost : null,
          'desc',
          a,
          b
        );
      case 'price_asc':
        return compareNullableNumbers(
          a.wishlist ? a.wishlist.totalCost : null,
          b.wishlist ? b.wishlist.totalCost : null,
          'asc',
          a,
          b
        );
      case 'name_asc':
        return compareNameAsc(a, b);
      case 'name_desc':
        return compareNameAsc(b, a);
      case 'edited_desc':
        return compareNullableNumbers(
          parseTimestampMs(getEffectiveEditedAt(a)),
          parseTimestampMs(getEffectiveEditedAt(b)),
          'desc',
          a,
          b
        );
      case 'edited_asc':
        return compareNullableNumbers(
          parseTimestampMs(getEffectiveEditedAt(a)),
          parseTimestampMs(getEffectiveEditedAt(b)),
          'asc',
          a,
          b
        );
      default:
        return 0;
    }
  });
}

/**
 * Returns a non-blocking hint if the organizer entered an inverted date or price range.
 */
export function getRosterFilterValidationHint(
  filters: OrganizerRosterFilters
): string | null {
  const fromDate = filters.submittedFrom.trim();
  const toDate = filters.submittedTo.trim();
  if (fromDate && toDate && fromDate > toDate) {
    return 'Submission "From" date is after the "To" date.';
  }

  const minPrice = parsePriceFilterInput(filters.minPrice);
  const maxPrice = parsePriceFilterInput(filters.maxPrice);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    return 'Minimum gift price is greater than maximum gift price.';
  }

  return null;
}

/**
 * Returns true if any filter or non-default sort is currently applied.
 */
export function hasActiveRosterControls(
  filters: OrganizerRosterFilters,
  sortBy: OrganizerRosterSort
): boolean {
  return (
    filters.searchQuery.trim().length > 0 ||
    filters.groupId !== 'all' ||
    filters.submittedFrom.trim().length > 0 ||
    filters.submittedTo.trim().length > 0 ||
    filters.minPrice.trim().length > 0 ||
    filters.maxPrice.trim().length > 0 ||
    filters.status !== 'all' ||
    sortBy !== 'default'
  );
}

/**
 * Builds removable summary chips for all currently active filters and non-default sort.
 */
export function getActiveRosterFilterChips(
  filters: OrganizerRosterFilters,
  sortBy: OrganizerRosterSort,
  groups: ReadonlyArray<{ id: string; name: string }>
): ActiveRosterFilterChip[] {
  const chips: ActiveRosterFilterChip[] = [];

  if (filters.searchQuery.trim()) {
    chips.push({
      key: 'searchQuery',
      label: `Name: "${filters.searchQuery.trim()}"`,
    });
  }

  if (filters.groupId !== 'all') {
    const grpName = groups.find((g) => g.id === filters.groupId)?.name || filters.groupId;
    chips.push({
      key: 'groupId',
      label: `Group: ${grpName}`,
    });
  }

  if (filters.status !== 'all') {
    const statusLabel =
      ROSTER_STATUS_OPTIONS.find((s) => s.value === filters.status)?.label || filters.status;
    chips.push({
      key: 'status',
      label: `Status: ${statusLabel}`,
    });
  }

  if (filters.submittedFrom.trim()) {
    chips.push({
      key: 'submittedFrom',
      label: `Submitted from: ${filters.submittedFrom.trim()}`,
    });
  }

  if (filters.submittedTo.trim()) {
    chips.push({
      key: 'submittedTo',
      label: `Submitted to: ${filters.submittedTo.trim()}`,
    });
  }

  const minVal = parsePriceFilterInput(filters.minPrice);
  if (minVal !== null) {
    chips.push({
      key: 'minPrice',
      label: `Min price: ₱${minVal.toLocaleString()}`,
    });
  }

  const maxVal = parsePriceFilterInput(filters.maxPrice);
  if (maxVal !== null) {
    chips.push({
      key: 'maxPrice',
      label: `Max price: ₱${maxVal.toLocaleString()}`,
    });
  }

  if (sortBy !== 'default') {
    const sortLabel = ROSTER_SORT_OPTIONS.find((s) => s.value === sortBy)?.label || sortBy;
    chips.push({
      key: 'sortBy',
      label: `Sort: ${sortLabel}`,
    });
  }

  return chips;
}
