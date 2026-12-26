import 'server-only';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../supabase/server';
import { FAMILY_GROUPS, INITIAL_PARTICIPANTS } from '../../data/mockData';
import {
  type PublicChristmasExhibitData,
  type RawExhibitGroupOrderRow,
  type RawExhibitParticipantRow,
  type RawExhibitTrackingRow,
  type RawExhibitWishlistRow,
  projectPublicChristmasExhibit,
} from './christmasExhibit';

/**
 * Least-privilege server-only loader for the public Monito Monita 2026 Christmas Exhibit.
 *
 * Security & privacy guarantees:
 * - Queries ONLY the minimal columns required to project the completed gift exchange outcome:
 *   `participants(id, name, family_group_id, display_order)`, `family_groups(id, code)`,
 *   `wishlists(participant_id, gift_name, specifications, unit_price, quantity, total_cost, excess, is_surprise)` (strictly `status = 'approved'`),
 *   and `christmas_gift_tracking(recipient_id, picker_id, fulfillment_status, organizer_outcome)`.
 * - NEVER queries `christmas_gift_tracking_history` (admin audit logs remain strictly private).
 * - NEVER selects `notes`, `organizer_note`, `created_at`, `updated_at`, drafts, or emails.
 * - Strips all internal IDs and family group identifiers before returning the public DTO.
 * - Preserves existing RLS isolation on `christmas_gift_tracking` and
 *   `christmas_gift_tracking_history` (zero anon/public DB privileges).
 */
export async function loadPublicChristmasExhibitData(
  now: Date = new Date()
): Promise<PublicChristmasExhibitData> {
  const buildFallback = () =>
    projectPublicChristmasExhibit({
      groups: FAMILY_GROUPS.map((g) => ({ id: g.id, code: g.code })),
      participants: INITIAL_PARTICIPANTS.map((p, idx) => ({
        id: p.id,
        name: p.name,
        family_group_id: p.groupId,
        display_order: idx + 1,
      })),
      trackingRows: [],
      wishlistRows: INITIAL_PARTICIPANTS.filter(
        (p) => p.activeWishlist && p.activeWishlist.status === 'approved'
      ).map((p) => {
        const w = p.activeWishlist!;
        return {
          participant_id: p.id,
          gift_name: w.giftName,
          specifications: w.specifications ?? null,
          unit_price: w.unitPrice,
          quantity: w.quantity,
          total_cost: w.totalCost,
          excess: w.excess,
          is_surprise: w.isSurprise,
        };
      }),
      dataSource: 'fallback',
      now,
    });

  if (!isSupabaseServerConfigured) {
    return buildFallback();
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return buildFallback();
  }

  try {
    const [groupsResult, participantsResult, wishlistsResult, trackingResult] = await Promise.all([
      client.from('family_groups').select('id, code').order('code', { ascending: true }),
      client
        .from('participants')
        .select('id, name, family_group_id, display_order')
        .order('display_order', { ascending: true }),
      client
        .from('wishlists')
        .select(
          'participant_id, gift_name, specifications, unit_price, quantity, total_cost, excess, is_surprise'
        )
        .eq('status', 'approved'),
      client
        .from('christmas_gift_tracking')
        .select('recipient_id, picker_id, fulfillment_status, organizer_outcome'),
    ]);

    if (
      groupsResult.error ||
      !groupsResult.data ||
      participantsResult.error ||
      !participantsResult.data
    ) {
      console.error(
        '[Christmas Exhibit] Failed to load roster:',
        groupsResult.error?.message || participantsResult.error?.message
      );
      return buildFallback();
    }

    if (wishlistsResult.error) {
      console.error(
        '[Christmas Exhibit] Failed to load approved wishlists:',
        wishlistsResult.error.message
      );
    }

    if (trackingResult.error) {
      console.error(
        '[Christmas Exhibit] Failed to load tracking outcomes:',
        trackingResult.error.message
      );
    }

    return projectPublicChristmasExhibit({
      groups: groupsResult.data as RawExhibitGroupOrderRow[],
      participants: participantsResult.data as RawExhibitParticipantRow[],
      wishlistRows: (wishlistsResult.data || []) as RawExhibitWishlistRow[],
      trackingRows: (trackingResult.data || []) as RawExhibitTrackingRow[],
      dataSource: 'supabase',
      now,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Christmas Exhibit] Unexpected server error:', message);
    return buildFallback();
  }
}
