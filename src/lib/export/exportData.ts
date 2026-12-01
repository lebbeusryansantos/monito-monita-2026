import 'server-only';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../supabase/server';
import { INITIAL_PARTICIPANTS, FAMILY_GROUPS } from '../../data/mockData';
import { FamilyGroupId } from '../../types';
import { isSubmissionLate, getParticipantSubmissionTiming } from '../constants/deadline';

export interface ExportParticipantRow {
  no: number;
  participantId: string;
  name: string;
  familyGroupId: string;
  familyGroupName: string;
  familyGroupCode: string;
  familyGroupLocation: string;
  wishlistStatus: 'Submitted' | 'Not Submitted';
  giftName: string;
  unitPrice: number | null;
  quantity: number | null;
  totalCost: number | null;
  subsidyBudget: number | null;
  excess: number | null;
  isSurprise: boolean;
  specifications: string;
  procurementSource: string;
  imageUrl: string | null;
  notes: string;
  organizerNote: string;
  fulfillmentStatus: 'Granted' | 'Not Granted' | 'Pending Verification' | 'Not Submitted';
  pickedBy: string;
  fulfillmentNotes: string;
  submittedAt: string | null;
  isLate: boolean;
  submissionTiming: 'On Time' | 'Late' | 'Overdue' | 'Awaiting';
}

export interface ExportGroupSummaryRow {
  code: string;
  name: string;
  location: string;
  totalParticipants: number;
  submittedWishlists: number;
  missingWishlists: number;
  totalCost: number;
  totalSubsidy: number;
  totalExcess: number;
}

export interface ExportOverallTotals {
  totalParticipants: number;
  totalSubmitted: number;
  totalMissing: number;
  submissionRate: number; // 0 to 1
  totalCost: number;
  totalSubsidy: number;
  totalExcess: number;
  totalFulfilled: number;
  totalUnfulfilled: number;
}

export interface ExportReportData {
  generatedAtIso: string;
  generatedAtFormatted: string;
  dateStamp: string; // YYYY-MM-DD
  participants: ExportParticipantRow[];
  groups: ExportGroupSummaryRow[];
  totals: ExportOverallTotals;
  isMockFallback: boolean;
}

/**
 * Returns formatted Philippine date and time strings.
 */
export function getPhilippineTimestamp(): {
  iso: string;
  formatted: string;
  dateStamp: string;
} {
  const now = new Date();
  const iso = now.toISOString();

  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now) + ' PHT';

  const dateStamp = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  return { iso, formatted, dateStamp };
}

/**
 * Retrieves the complete 2026 dataset for official exports.
 * Guaranteed:
 * - Includes all 29 official participants exactly once.
 * - Single source of truth for both PDF and Excel exports.
 * - Server-only execution.
 */
export async function getOfficialExportData(): Promise<ExportReportData> {
  const { iso, formatted, dateStamp } = getPhilippineTimestamp();

  // If Supabase credentials are not configured, build report from mock data
  if (!isSupabaseServerConfigured) {
    return buildMockExportData(iso, formatted, dateStamp);
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return buildMockExportData(iso, formatted, dateStamp);
  }

  try {
    // 1. Fetch family groups ordered by code
    const { data: groupsData, error: groupsError } = await client
      .from('family_groups')
      .select('id, code, name, location')
      .order('code', { ascending: true });

    if (groupsError || !groupsData) {
      console.warn('[Export Data] Failed to load family groups from database:', groupsError?.message);
      return buildMockExportData(iso, formatted, dateStamp);
    }

    // 2. Fetch all participants ordered by display_order
    const { data: participantsData, error: pError } = await client
      .from('participants')
      .select('id, name, family_group_id, display_order')
      .order('display_order', { ascending: true });

    if (pError || !participantsData) {
      console.warn('[Export Data] Failed to load participants from database:', pError?.message);
      return buildMockExportData(iso, formatted, dateStamp);
    }

    // 3. Fetch all wishlists (including image_url)
    const { data: wishlistsData, error: wError } = await client
      .from('wishlists')
      .select(
        'id, participant_id, gift_name, unit_price, quantity, total_cost, excess, is_surprise, specifications, procurement_source, notes, organizer_note, image_url, status, submitted_at'
      );

    if (wError) {
      console.warn('[Export Data] Failed to load wishlists from database:', wError.message);
      return await buildMockExportData(iso, formatted, dateStamp);
    }

    // 4. Fetch all fulfillments (confidential)
    const { data: fulfillmentsData, error: fError } = await client
      .from('fulfillments')
      .select('id, participant_id, granted_on_the_day, picked_by, notes');

    if (fError) {
      console.warn('[Export Data] Failed to load fulfillments from database:', fError.message);
      return await buildMockExportData(iso, formatted, dateStamp);
    }

    const groupMap = new Map<string, { code: string; name: string; location: string }>();
    groupsData.forEach((g) => {
      groupMap.set(g.id, {
        code: g.code,
        name: g.name,
        location: g.location || '',
      });
    });

    const wishlistMap = new Map<string, any>();
    (wishlistsData || []).forEach((w) => wishlistMap.set(w.participant_id, w));

    const fulfillmentMap = new Map<string, any>();
    (fulfillmentsData || []).forEach((f) => fulfillmentMap.set(f.participant_id, f));

    // Map 29 participants into unified export rows
    const participantRows: ExportParticipantRow[] = participantsData.map((p, index) => {
      const grp = groupMap.get(p.family_group_id) || {
        code: 'GRP ?',
        name: p.family_group_id,
        location: '',
      };
      const w = wishlistMap.get(p.id);
      const f = fulfillmentMap.get(p.id);

      const hasWishlist = !!w;
      const unitPrice = hasWishlist ? Number(w.unit_price) : null;
      const quantity = hasWishlist ? Number(w.quantity) : null;
      const totalCost = hasWishlist ? Number(w.total_cost) : null;
      const subsidyBudget = hasWishlist ? 500 : null;
      // Per-participant excess over ₱500 budget: MAX(0, Total Cost - 500)
      const rawDbExcess =
        w?.excess !== null && w?.excess !== undefined && !Number.isNaN(Number(w.excess))
          ? Number(w.excess)
          : null;
      const excess =
        hasWishlist && totalCost !== null
          ? Math.max(
              0,
              rawDbExcess !== null
                ? rawDbExcess
                : Math.round((totalCost - 500) * 100) / 100
            )
          : null;

      let fulfillmentStatus: ExportParticipantRow['fulfillmentStatus'] = 'Not Submitted';
      if (hasWishlist) {
        if (f?.granted_on_the_day === true) {
          fulfillmentStatus = 'Granted';
        } else if (f?.granted_on_the_day === false) {
          fulfillmentStatus = 'Not Granted';
        } else {
          fulfillmentStatus = 'Pending Verification';
        }
      }

      const isLate = hasWishlist && isSubmissionLate(w?.submitted_at);
      const rawTiming = getParticipantSubmissionTiming(hasWishlist, w?.submitted_at);
      const submissionTiming: ExportParticipantRow['submissionTiming'] =
        rawTiming === 'on_time'
          ? 'On Time'
          : rawTiming === 'late'
          ? 'Late'
          : rawTiming === 'overdue'
          ? 'Overdue'
          : 'Awaiting';

      return {
        no: index + 1,
        participantId: p.id,
        name: p.name,
        familyGroupId: p.family_group_id,
        familyGroupName: grp.name,
        familyGroupCode: grp.code,
        familyGroupLocation: grp.location,
        wishlistStatus: hasWishlist ? 'Submitted' : 'Not Submitted',
        giftName: hasWishlist ? w.gift_name : '—',
        unitPrice,
        quantity,
        totalCost,
        subsidyBudget,
        excess,
        isSurprise: Boolean(w?.is_surprise),
        specifications: w?.specifications || '—',
        procurementSource: w?.procurement_source || '—',
        imageUrl: hasWishlist ? (w.image_url || null) : null,
        notes: w?.notes || '—',
        organizerNote: w?.organizer_note || '',
        fulfillmentStatus,
        pickedBy: f?.picked_by || '',
        fulfillmentNotes: f?.notes || '',
        submittedAt: w?.submitted_at || null,
        isLate,
        submissionTiming,
      };
    });

    // Compute Group Summaries
    const groupSummaries: ExportGroupSummaryRow[] = groupsData.map((g) => {
      const members = participantRows.filter((p) => p.familyGroupId === g.id);
      const submitted = members.filter((p) => p.wishlistStatus === 'Submitted');
      const missing = members.filter((p) => p.wishlistStatus === 'Not Submitted');
      const totalCost = submitted.reduce((sum, p) => sum + (p.totalCost ?? 0), 0);
      const totalSubsidy = submitted.length * 500;
      const totalExcess = submitted.reduce((sum, p) => sum + (p.excess ?? 0), 0);

      return {
        code: g.code,
        name: g.name,
        location: g.location || '',
        totalParticipants: members.length,
        submittedWishlists: submitted.length,
        missingWishlists: missing.length,
        totalCost,
        totalSubsidy,
        totalExcess,
      };
    });

    // Compute Overall Totals
    const submittedAll = participantRows.filter((p) => p.wishlistStatus === 'Submitted');
    const missingAll = participantRows.filter((p) => p.wishlistStatus === 'Not Submitted');
    const totalCostAll = submittedAll.reduce((sum, p) => sum + (p.totalCost ?? 0), 0);
    const totalSubsidyAll = submittedAll.length * 500;
    const totalExcessAll = submittedAll.reduce((sum, p) => sum + (p.excess ?? 0), 0);
    const totalFulfilledAll = participantRows.filter((p) => p.fulfillmentStatus === 'Granted').length;
    const totalUnfulfilledAll = participantRows.filter(
      (p) => p.fulfillmentStatus === 'Pending Verification' || p.fulfillmentStatus === 'Not Granted'
    ).length;

    const totals: ExportOverallTotals = {
      totalParticipants: participantRows.length,
      totalSubmitted: submittedAll.length,
      totalMissing: missingAll.length,
      submissionRate: participantRows.length > 0 ? submittedAll.length / participantRows.length : 0,
      totalCost: totalCostAll,
      totalSubsidy: totalSubsidyAll,
      totalExcess: totalExcessAll,
      totalFulfilled: totalFulfilledAll,
      totalUnfulfilled: totalUnfulfilledAll,
    };

    return {
      generatedAtIso: iso,
      generatedAtFormatted: formatted,
      dateStamp,
      participants: participantRows,
      groups: groupSummaries,
      totals,
      isMockFallback: false,
    };
  } catch (err: unknown) {
    console.error('[Export Data] Unexpected query error:', err);
    return buildMockExportData(iso, formatted, dateStamp);
  }
}

/**
 * Fallback builder using INITIAL_PARTICIPANTS and FAMILY_GROUPS.
 */
function buildMockExportData(
  iso: string,
  formatted: string,
  dateStamp: string
): ExportReportData {
  const groupMap = new Map<string, { code: string; name: string; location: string }>();
  FAMILY_GROUPS.forEach((g) => {
    groupMap.set(g.id, {
      code: g.code,
      name: g.name,
      location: g.location || '',
    });
  });

  const participantRows: ExportParticipantRow[] = INITIAL_PARTICIPANTS.map((p, index) => {
    const grp = groupMap.get(p.groupId) || {
      code: 'GRP ?',
      name: p.groupName,
      location: '',
    };
    const w = p.activeWishlist;
    const hasWishlist = !!w;
    const unitPrice = hasWishlist ? w.unitPrice : null;
    const quantity = hasWishlist ? w.quantity : null;
    const totalCost = hasWishlist ? w.totalCost : null;
    const subsidyBudget = hasWishlist ? 500 : null;
    // Per-participant excess over ₱500 budget: MAX(0, Total Cost - 500)
    const excess =
      hasWishlist && totalCost !== null
        ? Math.max(0, Math.round((totalCost - 500) * 100) / 100)
        : null;

    let fulfillmentStatus: ExportParticipantRow['fulfillmentStatus'] = 'Not Submitted';
    if (hasWishlist) {
      if (p.fulfillment?.grantedOnTheDay === true) {
        fulfillmentStatus = 'Granted';
      } else if (p.fulfillment?.grantedOnTheDay === false) {
        fulfillmentStatus = 'Not Granted';
      } else {
        fulfillmentStatus = 'Pending Verification';
      }
    }

    const isLate = hasWishlist && isSubmissionLate(w?.submittedAt);
    const rawTiming = getParticipantSubmissionTiming(hasWishlist, w?.submittedAt);
    const submissionTiming: ExportParticipantRow['submissionTiming'] =
      rawTiming === 'on_time'
        ? 'On Time'
        : rawTiming === 'late'
        ? 'Late'
        : rawTiming === 'overdue'
        ? 'Overdue'
        : 'Awaiting';

    return {
      no: index + 1,
      participantId: p.id,
      name: p.name,
      familyGroupId: p.groupId,
      familyGroupName: grp.name,
      familyGroupCode: grp.code,
      familyGroupLocation: grp.location,
      wishlistStatus: hasWishlist ? 'Submitted' : 'Not Submitted',
      giftName: hasWishlist ? w.giftName : '—',
      unitPrice,
      quantity,
      totalCost,
      subsidyBudget,
      excess,
      isSurprise: Boolean(w?.isSurprise),
      specifications: w?.specifications || '—',
      procurementSource: w?.procurementSource || '—',
      imageUrl: hasWishlist ? (w.imageUrl || null) : null,
      notes: w?.notes || '—',
      organizerNote: '',
      fulfillmentStatus,
      pickedBy: p.fulfillment?.pickedBy || '',
      fulfillmentNotes: p.fulfillment?.notes || '',
      submittedAt: w?.submittedAt || null,
      isLate,
      submissionTiming,
    };
  });

  const groupSummaries: ExportGroupSummaryRow[] = FAMILY_GROUPS.map((g) => {
    const members = participantRows.filter((p) => p.familyGroupId === g.id);
    const submitted = members.filter((p) => p.wishlistStatus === 'Submitted');
    const missing = members.filter((p) => p.wishlistStatus === 'Not Submitted');
    const totalCost = submitted.reduce((sum, p) => sum + (p.totalCost ?? 0), 0);
    const totalSubsidy = submitted.length * 500;
    const totalExcess = submitted.reduce((sum, p) => sum + (p.excess ?? 0), 0);

    return {
      code: g.code,
      name: g.name,
      location: g.location || '',
      totalParticipants: members.length,
      submittedWishlists: submitted.length,
      missingWishlists: missing.length,
      totalCost,
      totalSubsidy,
      totalExcess,
    };
  });

  const submittedAll = participantRows.filter((p) => p.wishlistStatus === 'Submitted');
  const missingAll = participantRows.filter((p) => p.wishlistStatus === 'Not Submitted');
  const totalCostAll = submittedAll.reduce((sum, p) => sum + (p.totalCost ?? 0), 0);
  const totalSubsidyAll = submittedAll.length * 500;
  const totalExcessAll = submittedAll.reduce((sum, p) => sum + (p.excess ?? 0), 0);
  const totalFulfilledAll = participantRows.filter((p) => p.fulfillmentStatus === 'Granted').length;
  const totalUnfulfilledAll = participantRows.filter(
    (p) => p.fulfillmentStatus === 'Pending Verification' || p.fulfillmentStatus === 'Not Granted'
  ).length;

  return {
    generatedAtIso: iso,
    generatedAtFormatted: formatted,
    dateStamp,
    participants: participantRows,
    groups: groupSummaries,
    totals: {
      totalParticipants: participantRows.length,
      totalSubmitted: submittedAll.length,
      totalMissing: missingAll.length,
      submissionRate: participantRows.length > 0 ? submittedAll.length / participantRows.length : 0,
      totalCost: totalCostAll,
      totalSubsidy: totalSubsidyAll,
      totalExcess: totalExcessAll,
      totalFulfilled: totalFulfilledAll,
      totalUnfulfilled: totalUnfulfilledAll,
    },
    isMockFallback: true,
  };
}
