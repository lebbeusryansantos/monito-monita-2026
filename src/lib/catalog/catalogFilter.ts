import type { FamilyGroup, Participant } from '../../types';

export type CatalogStatusFilter = 'all' | 'submitted' | 'unsubmitted';

export type CatalogSortOption =
  | 'default'
  | 'name_asc'
  | 'name_desc'
  | 'price_asc'
  | 'price_desc'
  | 'submitted_desc'
  | 'submitted_asc';

export interface CatalogFilterState {
  searchQuery: string;
  selectedGroup: string;
  statusFilter: CatalogStatusFilter;
  sortBy: CatalogSortOption;
}

export interface CatalogActiveFilterChip {
  key: 'searchQuery' | 'selectedGroup' | 'statusFilter' | 'sortBy';
  label: string;
}

export const DEFAULT_CATALOG_FILTER_STATE: CatalogFilterState = {
  searchQuery: '',
  selectedGroup: 'all',
  statusFilter: 'all',
  sortBy: 'default',
};

export const CATALOG_SORT_OPTIONS: ReadonlyArray<{
  value: CatalogSortOption;
  label: string;
}> = [
  { value: 'default', label: 'Default order' },
  { value: 'name_asc', label: 'Participant name: A–Z' },
  { value: 'name_desc', label: 'Participant name: Z–A' },
  { value: 'price_asc', label: 'Gift price: Lowest to Highest' },
  { value: 'price_desc', label: 'Gift price: Highest to Lowest' },
  { value: 'submitted_desc', label: 'Recently submitted' },
  { value: 'submitted_asc', label: 'Oldest submission' },
];

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function compareNameAsc(a: Participant, b: Participant): number {
  const cmp = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  if (cmp !== 0) return cmp;
  return a.id.localeCompare(b.id);
}

/**
 * Compares optional numeric values (total cost or submission timestamp) with NULLS LAST
 * semantics so waiting/unsubmitted participants stay cleanly at the end in both directions.
 */
function compareNullableNumbers(
  aVal: number | null,
  bVal: number | null,
  direction: 'asc' | 'desc',
  a: Participant,
  b: Participant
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
 * Pure, non-mutating public catalog filter + deterministic sort pipeline.
 * Searches participant name, desired gift name, family group, and gift specifications.
 */
export function filterAndSortCatalogParticipants(
  participants: readonly Participant[],
  state: CatalogFilterState
): Participant[] {
  const query = state.searchQuery.trim().toLowerCase();

  const filtered = participants.filter((p) => {
    // 1. Family group filter
    if (state.selectedGroup !== 'all' && p.groupId !== state.selectedGroup) {
      return false;
    }

    // 2. Submission status filter
    if (state.statusFilter === 'submitted' && !p.activeWishlist) {
      return false;
    }
    if (state.statusFilter === 'unsubmitted' && !!p.activeWishlist) {
      return false;
    }

    // 3. Search across participant name, desired gift name, family group, and specifications
    if (query) {
      const matchesName = p.name.toLowerCase().includes(query);
      const matchesGroup = p.groupName.toLowerCase().includes(query);
      const matchesGift = Boolean(
        p.activeWishlist?.giftName && p.activeWishlist.giftName.toLowerCase().includes(query)
      );
      const matchesSpecs = Boolean(
        p.activeWishlist?.specifications &&
          p.activeWishlist.specifications.toLowerCase().includes(query)
      );
      if (!matchesName && !matchesGroup && !matchesGift && !matchesSpecs) {
        return false;
      }
    }

    return true;
  });

  if (state.sortBy === 'default') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    switch (state.sortBy) {
      case 'name_asc':
        return compareNameAsc(a, b);
      case 'name_desc':
        return compareNameAsc(b, a);
      case 'price_asc':
        return compareNullableNumbers(
          a.activeWishlist && Number.isFinite(a.activeWishlist.totalCost)
            ? a.activeWishlist.totalCost
            : null,
          b.activeWishlist && Number.isFinite(b.activeWishlist.totalCost)
            ? b.activeWishlist.totalCost
            : null,
          'asc',
          a,
          b
        );
      case 'price_desc':
        return compareNullableNumbers(
          a.activeWishlist && Number.isFinite(a.activeWishlist.totalCost)
            ? a.activeWishlist.totalCost
            : null,
          b.activeWishlist && Number.isFinite(b.activeWishlist.totalCost)
            ? b.activeWishlist.totalCost
            : null,
          'desc',
          a,
          b
        );
      case 'submitted_desc':
        return compareNullableNumbers(
          parseTimestampMs(a.activeWishlist?.submittedAt),
          parseTimestampMs(b.activeWishlist?.submittedAt),
          'desc',
          a,
          b
        );
      case 'submitted_asc':
        return compareNullableNumbers(
          parseTimestampMs(a.activeWishlist?.submittedAt),
          parseTimestampMs(b.activeWishlist?.submittedAt),
          'asc',
          a,
          b
        );
      default:
        return 0;
    }
  });
}

export function hasActiveCatalogControls(state: CatalogFilterState): boolean {
  return (
    state.searchQuery.trim().length > 0 ||
    state.selectedGroup !== 'all' ||
    state.statusFilter !== 'all' ||
    state.sortBy !== 'default'
  );
}

export function getActiveCatalogFilterChips(
  state: CatalogFilterState,
  groups: readonly FamilyGroup[]
): CatalogActiveFilterChip[] {
  const chips: CatalogActiveFilterChip[] = [];

  if (state.searchQuery.trim()) {
    chips.push({
      key: 'searchQuery',
      label: `Search: "${state.searchQuery.trim()}"`,
    });
  }

  if (state.statusFilter !== 'all') {
    chips.push({
      key: 'statusFilter',
      label: state.statusFilter === 'submitted' ? 'Status: Submitted' : 'Status: Waiting',
    });
  }

  if (state.selectedGroup !== 'all') {
    const groupName = groups.find((g) => g.id === state.selectedGroup)?.name || state.selectedGroup;
    chips.push({
      key: 'selectedGroup',
      label: `Group: ${groupName}`,
    });
  }

  if (state.sortBy !== 'default') {
    const sortLabel =
      CATALOG_SORT_OPTIONS.find((opt) => opt.value === state.sortBy)?.label || state.sortBy;
    chips.push({
      key: 'sortBy',
      label: `Sort: ${sortLabel}`,
    });
  }

  return chips;
}
