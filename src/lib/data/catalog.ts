import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { INITIAL_PARTICIPANTS, FAMILY_GROUPS } from '../../data/mockData';
import { Participant, FamilyGroup, WishlistItem, FamilyGroupId } from '../../types';
import { isSubmissionLate } from '../constants/deadline';

export type CatalogDataSource = 'supabase' | 'mock_unconfigured' | 'mock_fallback';

export interface CatalogDataResult {
  participants: Participant[];
  groups: FamilyGroup[];
  dataSource: CatalogDataSource;
  errorMessage?: string;
}

export interface DatabaseFamilyGroupRow {
  id: string;
  code: string;
  name: string;
  location: string | null;
  created_at?: string;
}

export interface DatabaseParticipantRow {
  id: string;
  name: string;
  family_group_id: string;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface DatabaseCatalogViewRow {
  participant_id: string;
  participant_name: string;
  family_group_id: string;
  family_group_name: string;
  family_group_code: string;
  wishlist_id: string;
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
  submitted_at: string;
  updated_at?: string | null;
  participant_edited_at?: string | null;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Modern publishable key (preferred, e.g. sb_publishable_...) takes precedence over legacy anon key
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabasePublishableKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabasePublishableKey.includes('your-publishable-key') &&
    !supabasePublishableKey.includes('your-anon-public-key')
);

/**
 * Pure mapping function converting raw Supabase database rows into the application's
 * UI data models.
 *
 * Guarantees:
 * - Only approved public fields from public_catalog_view are mapped.
 * - organizer_note is strictly omitted.
 * - fulfillments is strictly omitted (set to undefined in public catalog view).
 * - Generated fiscal values (total_cost, excess) are parsed cleanly as numbers.
 */
export function mapDatabaseToUI(
  groupsRows: DatabaseFamilyGroupRow[],
  participantsRows: DatabaseParticipantRow[],
  catalogRows: DatabaseCatalogViewRow[]
): { groups: FamilyGroup[]; participants: Participant[] } {
  // 1. Map family groups
  const groups: FamilyGroup[] = groupsRows.map((g) => ({
    id: g.id as FamilyGroupId,
    code: g.code,
    name: g.name,
    location: g.location || '',
  }));

  const groupMap = new Map<string, FamilyGroup>();
  groups.forEach((g) => groupMap.set(g.id, g));

  // 2. Map public catalog items by participant_id
  const wishlistByParticipant = new Map<string, WishlistItem>();
  catalogRows.forEach((row) => {
    const unitPrice =
      typeof row.unit_price === 'number' ? row.unit_price : parseFloat(row.unit_price || '0');
    const quantity =
      typeof row.quantity === 'number'
        ? row.quantity
        : parseInt(String(row.quantity || 1), 10);
    const totalCost =
      typeof row.total_cost === 'number' ? row.total_cost : parseFloat(row.total_cost || '0');
    const excess =
      typeof row.excess === 'number' ? row.excess : parseFloat(row.excess || '0');

    const submittedAt = row.submitted_at;
    const hasParticipantEditedCol = Object.prototype.hasOwnProperty.call(
      row,
      'participant_edited_at'
    );
    const participantEditedAt = row.participant_edited_at || undefined;
    const rawUpdatedAt = row.updated_at || undefined;
    const isLate = isSubmissionLate(submittedAt);

    // Critical Requirement: A wishlist is only EDITED if a participant successfully saved a
    // modification to their existing wishlist. Organizer-only actions (such as adding or
    // clearing an internal organizer_note), opening the form, confirming identity, or
    // canceling must NEVER mark a wishlist as EDITED.
    // - When `participant_edited_at` is present (post-Phase 3 migration), it is the sole
    //   authoritative signal: NULL on initial submission, populated only on participant edits.
    // - Pre-migration fallback uses `updated_at > submitted_at + 1000ms` when column is absent.
    const isEdited = hasParticipantEditedCol
      ? Boolean(participantEditedAt)
      : Boolean(
          rawUpdatedAt &&
            submittedAt &&
            new Date(rawUpdatedAt).getTime() - new Date(submittedAt).getTime() > 1000
        );
    const effectiveEditedAt = hasParticipantEditedCol
      ? participantEditedAt
      : isEdited
      ? rawUpdatedAt
      : undefined;
    const isLateEdit = Boolean(isEdited && effectiveEditedAt && isSubmissionLate(effectiveEditedAt));
    const updatedAt = effectiveEditedAt || submittedAt;

    const item: WishlistItem = {
      id: row.wishlist_id,
      participantId: row.participant_id,
      giftName: row.gift_name,
      unitPrice: isNaN(unitPrice) ? 0 : unitPrice,
      quantity: isNaN(quantity) ? 1 : quantity,
      totalCost: isNaN(totalCost) ? 0 : totalCost,
      excess: isNaN(excess) ? 0 : excess,
      isSurprise: Boolean(row.is_surprise),
      specifications: row.specifications || undefined,
      procurementSource: row.procurement_source || undefined,
      imageUrl: row.image_url || undefined,
      notes: row.notes || undefined,
      status: 'approved',
      submittedAt,
      updatedAt,
      versionUpdatedAt: rawUpdatedAt || submittedAt,
      versionEditedAt: hasParticipantEditedCol ? (row.participant_edited_at ?? null) : undefined,
      isLate,
      isEdited,
      isLateEdit,
    };
    wishlistByParticipant.set(row.participant_id, item);
  });

  // 3. Map participants ordered by family group code, then display_order (keeps newly added members grouped with their family)
  const sortedParticipantsRows = [...participantsRows].sort((a, b) => {
    const grpA = groupMap.get(a.family_group_id);
    const grpB = groupMap.get(b.family_group_id);
    const codeA = grpA?.code || a.family_group_id;
    const codeB = grpB?.code || b.family_group_id;
    const codeCmp = codeA.localeCompare(codeB);
    if (codeCmp !== 0) return codeCmp;
    if (a.display_order !== b.display_order) return a.display_order - b.display_order;
    return a.name.localeCompare(b.name);
  });

  const participants: Participant[] = sortedParticipantsRows.map((p) => {
    const grp = groupMap.get(p.family_group_id);
    return {
      id: p.id,
      name: p.name,
      groupId: p.family_group_id as FamilyGroupId,
      groupName: grp ? grp.name : p.family_group_id,
      activeWishlist: wishlistByParticipant.get(p.id) || undefined,
      // Strictly undefined in public catalog mapping - confidential audit isolated
      fulfillment: undefined,
    };
  });

  return { groups, participants };
}

/**
 * Fetches public catalog and roster data from Supabase using least-privileged anonymous role.
 *
 * Fallback & Error Handling:
 * - If Supabase credentials are missing or placeholders: returns mock data with dataSource='mock_unconfigured'.
 * - If any query fails: logs diagnostic error details on the server and returns mock data with dataSource='mock_fallback'.
 * - If queries succeed: returns live data with dataSource='supabase'.
 */
export async function getPublicCatalogData(): Promise<CatalogDataResult> {
  if (!isSupabaseConfigured) {
    return {
      participants: INITIAL_PARTICIPANTS,
      groups: FAMILY_GROUPS,
      dataSource: 'mock_unconfigured',
    };
  }

  try {
    const publicClient = createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Fetch family groups
    const { data: groupsData, error: groupsError } = await publicClient
      .from('family_groups')
      .select('id, code, name, location')
      .order('code', { ascending: true });

    if (groupsError) {
      throw new Error(`Failed to query family_groups: ${groupsError.message}`);
    }

    // 2. Fetch participants
    const { data: participantsData, error: participantsError } = await publicClient
      .from('participants')
      .select('id, name, family_group_id, display_order')
      .order('display_order', { ascending: true });

    if (participantsError) {
      throw new Error(`Failed to query participants: ${participantsError.message}`);
    }

    // 3. Fetch public catalog view (strictly projects approved public fields)
    const { data: catalogData, error: catalogError } = await publicClient
      .from('public_catalog_view')
      .select(
        'participant_id, participant_name, family_group_id, family_group_name, family_group_code, wishlist_id, gift_name, unit_price, quantity, total_cost, excess, is_surprise, specifications, procurement_source, image_url, notes, submitted_at'
      );

    if (catalogError) {
      throw new Error(`Failed to query public_catalog_view: ${catalogError.message}`);
    }

    // Query wishlists edit timestamps (explicitly granted to anon) to enrich catalog items.
    // Prefers dedicated `participant_edited_at` (immune to organizer_note updates), with safe
    // fallback to `updated_at` if the Phase 3 migration has not yet been applied.
    let enrichedCatalogData: DatabaseCatalogViewRow[] = (catalogData || []) as DatabaseCatalogViewRow[];
    try {
      const { data: wishlistsMeta, error: metaError } = await publicClient
        .from('wishlists')
        .select('id, participant_id, updated_at, participant_edited_at');

      if (!metaError && wishlistsMeta) {
        const metaByParticipant = new Map(wishlistsMeta.map((w) => [w.participant_id, w]));
        enrichedCatalogData = enrichedCatalogData.map((row) => {
          const meta = metaByParticipant.get(row.participant_id);
          return {
            ...row,
            updated_at: meta?.updated_at || row.updated_at,
            participant_edited_at: meta ? meta.participant_edited_at ?? null : null,
          };
        });
      } else if (metaError) {
        // Fallback for environments where `participant_edited_at` migration is pending
        const { data: legacyMeta } = await publicClient
          .from('wishlists')
          .select('id, participant_id, updated_at');
        if (legacyMeta && legacyMeta.length > 0) {
          const metaByParticipant = new Map(legacyMeta.map((w) => [w.participant_id, w]));
          enrichedCatalogData = enrichedCatalogData.map((row) => {
            const meta = metaByParticipant.get(row.participant_id);
            return {
              ...row,
              updated_at: meta?.updated_at || row.updated_at,
            };
          });
        }
      }
    } catch {
      // Non-blocking fallback: catalog mapping continues even if extra metadata query fails
    }

    const { groups, participants } = mapDatabaseToUI(
      (groupsData || []) as DatabaseFamilyGroupRow[],
      (participantsData || []) as DatabaseParticipantRow[],
      enrichedCatalogData
    );

    return {
      participants,
      groups,
      dataSource: 'supabase',
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error(
      '[Catalog Data Access Error] Live query failed; using mock fallback:',
      errorMessage
    );

    return {
      participants: INITIAL_PARTICIPANTS,
      groups: FAMILY_GROUPS,
      dataSource: 'mock_fallback',
      errorMessage,
    };
  }
}
