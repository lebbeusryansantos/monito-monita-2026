import 'server-only';
import ExcelJS from 'exceljs';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../supabase/server';
import { formatPhilippineTimestamp } from '../constants/deadline';
import {
  CHRISTMAS_BUDGET_CAP,
  ChristmasTrackingRecord,
  FulfillmentStatusValue,
  OrganizerOutcomeValue,
  TrackerRosterOption,
  computeChristmasTrackerSummary,
  computePerParticipantExcess,
  getFulfillmentStatusLabel,
  getOrganizerOutcomeLabel,
  isValidFulfillmentStatus,
  isValidOrganizerOutcome,
} from './christmasTracker';

export interface ChristmasTrackingSnapshotResult {
  success: true;
  records: ChristmasTrackingRecord[];
  roster: TrackerRosterOption[];
  migrationPending: boolean;
  generatedAtFormatted: string;
  dateStamp: string;
}

export interface ChristmasTrackingSnapshotError {
  success: false;
  code: 'UNCONFIGURED' | 'DATABASE_ERROR';
  message: string;
}

function getManilaDateMeta(): { formatted: string; dateStamp: string } {
  const now = new Date();
  const formatted =
    new Intl.DateTimeFormat('en-US', {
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

  return { formatted, dateStamp };
}

/**
 * Server-only loader for the complete Christmas Day organizer tracking dataset.
 * Callers MUST independently enforce `getOrganizerAuthSession()` before invoking this function.
 *
 * - Reads participants, family groups, wishlists, and christmas_gift_tracking dynamically from Supabase.
 * - Never duplicates or hardcodes participant roster or wishlist data.
 * - Reuses exact per-participant excess rules (MAX(0, totalCost - 500)).
 */
export async function loadChristmasTrackingSnapshot(): Promise<
  ChristmasTrackingSnapshotResult | ChristmasTrackingSnapshotError
> {
  const { formatted, dateStamp } = getManilaDateMeta();

  if (!isSupabaseServerConfigured) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Supabase server credentials are not configured in this environment.',
    };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      code: 'UNCONFIGURED',
      message: 'Failed to initialize server-side Supabase client.',
    };
  }

  try {
    // 1. Fetch family groups dynamically
    const { data: groupsData, error: groupsError } = await client
      .from('family_groups')
      .select('id, code, name')
      .order('code', { ascending: true });

    if (groupsError || !groupsData) {
      console.error('[Christmas Tracker] Failed to load family_groups:', groupsError?.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Failed to load family groups from the database.',
      };
    }

    const groupMap = new Map<string, { code: string; name: string }>();
    for (const g of groupsData) {
      groupMap.set(g.id, { code: g.code, name: g.name });
    }

    // 2. Fetch all registered participants dynamically
    const { data: participantsData, error: pError } = await client
      .from('participants')
      .select('id, name, family_group_id, display_order')
      .order('display_order', { ascending: true });

    if (pError || !participantsData) {
      console.error('[Christmas Tracker] Failed to load participants:', pError?.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Failed to load participant roster from the database.',
      };
    }

    // 3. Fetch wishlists dynamically
    interface WishlistDbRow {
      id: string;
      participant_id: string;
      gift_name: string;
      specifications: string | null;
      procurement_source: string | null;
      image_url: string | null;
      is_surprise: boolean;
      unit_price: number | string;
      quantity: number | string;
      total_cost: number | string;
      excess: number | string | null;
    }

    const { data: wishlistsData, error: wError } = await client
      .from('wishlists')
      .select(
        'id, participant_id, gift_name, specifications, procurement_source, image_url, is_surprise, unit_price, quantity, total_cost, excess'
      );

    if (wError) {
      console.error('[Christmas Tracker] Failed to load wishlists:', wError.message);
      return {
        success: false,
        code: 'DATABASE_ERROR',
        message: 'Failed to load participant wishlists from the database.',
      };
    }

    const wishlistMap = new Map<string, WishlistDbRow>();
    ((wishlistsData || []) as WishlistDbRow[]).forEach((w) => wishlistMap.set(w.participant_id, w));

    // 4. Fetch organizer Christmas Day tracking records (gracefully detects 42P01 before migration is applied)
    interface TrackingDbRow {
      recipient_id: string;
      picker_id: string | null;
      fulfillment_status: string;
      organizer_outcome: string;
      notes: string | null;
      created_at: string | null;
      updated_at: string | null;
    }

    let migrationPending = false;
    const trackingMap = new Map<string, TrackingDbRow>();

    const { data: trackingData, error: tError } = await client
      .from('christmas_gift_tracking')
      .select(
        'recipient_id, picker_id, fulfillment_status, organizer_outcome, notes, created_at, updated_at'
      );

    if (tError) {
      if (tError.code === '42P01' || tError.message?.includes('christmas_gift_tracking')) {
        migrationPending = true;
      } else {
        console.error('[Christmas Tracker] Failed to load tracking records:', tError.message);
        return {
          success: false,
          code: 'DATABASE_ERROR',
          message: 'Failed to load organizer Christmas Day tracking records.',
        };
      }
    } else if (trackingData) {
      (trackingData as TrackingDbRow[]).forEach((row) => trackingMap.set(row.recipient_id, row));
    }

    // 5. Build dynamic roster options and one master record per registered recipient
    // Sort by family group code, then display_order so newly added members appear within their family group
    const sortedParticipants = [...participantsData].sort((a, b) => {
      const codeA = groupMap.get(a.family_group_id)?.code || a.family_group_id;
      const codeB = groupMap.get(b.family_group_id)?.code || b.family_group_id;
      const codeCmp = codeA.localeCompare(codeB);
      if (codeCmp !== 0) return codeCmp;
      if (a.display_order !== b.display_order) return a.display_order - b.display_order;
      return a.name.localeCompare(b.name);
    });

    const roster: TrackerRosterOption[] = sortedParticipants.map((p) => {
      const grp = groupMap.get(p.family_group_id) || { code: 'GRP ?', name: p.family_group_id };
      return {
        id: p.id,
        name: p.name,
        groupId: p.family_group_id,
        groupName: grp.name,
        groupCode: grp.code,
      };
    });

    const records: ChristmasTrackingRecord[] = sortedParticipants.map((p) => {
      const grp = groupMap.get(p.family_group_id) || { code: 'GRP ?', name: p.family_group_id };
      const w = wishlistMap.get(p.id);
      const t = trackingMap.get(p.id);

      const hasWishlist = Boolean(w);
      const unitPrice = hasWishlist ? Number(w!.unit_price) : null;
      const quantity = hasWishlist ? Number(w!.quantity) : null;
      const totalCost = hasWishlist ? Number(w!.total_cost) : null;
      const excess = hasWishlist ? computePerParticipantExcess(totalCost, w!.excess) : null;

      const fulfillmentStatus: FulfillmentStatusValue =
        t && isValidFulfillmentStatus(t.fulfillment_status) ? t.fulfillment_status : 'not_started';
      const organizerOutcome: OrganizerOutcomeValue =
        t && isValidOrganizerOutcome(t.organizer_outcome) ? t.organizer_outcome : 'pending';

      return {
        recipientId: p.id,
        recipientName: p.name,
        familyGroupId: p.family_group_id,
        familyGroupCode: grp.code,
        familyGroupName: grp.name,
        hasWishlist,
        wishlistId: w?.id ?? null,
        giftName: w?.gift_name ?? null,
        specifications: w?.specifications ?? null,
        procurementSource: w?.procurement_source ?? null,
        imageUrl: w?.image_url ?? null,
        isSurprise: Boolean(w?.is_surprise),
        unitPrice,
        quantity,
        totalCost,
        budget: CHRISTMAS_BUDGET_CAP,
        excess,
        pickerId: t?.picker_id ?? null,
        fulfillmentStatus,
        organizerOutcome,
        notes: t?.notes ?? '',
        createdAt: t?.created_at ?? null,
        updatedAt: t?.updated_at ?? null,
      };
    });

    return {
      success: true,
      records,
      roster,
      migrationPending,
      generatedAtFormatted: formatted,
      dateStamp,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Christmas Tracker] Unexpected error loading snapshot:', msg);
    return {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'An unexpected server error occurred while loading tracking records.',
    };
  }
}

const PHP_CURRENCY_FORMAT = '₱#,##0.00';

/**
 * Neutralizes spreadsheet formula injection in text cells exported to Excel
 * by prefixing strings beginning with =, +, -, @, tab, or carriage return with a
 * single apostrophe so Excel renders them strictly as literal text.
 */
export function sanitizeExcelStringCell(value: string | null | undefined): string {
  if (!value) return '';
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Generates an organizer-only Excel (.xlsx) backup of the Christmas Day Gift Tracker.
 */
export async function generateChristmasTrackerExcel(
  records: readonly ChristmasTrackingRecord[],
  roster: readonly TrackerRosterOption[],
  generatedAtFormatted: string
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Monito Monita 2026 Organizer System';
  workbook.created = new Date();

  const rosterById = new Map<string, TrackerRosterOption>(roster.map((r) => [r.id, r]));

  const headerFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F4C3A' },
  };
  const headerFont: Partial<ExcelJS.Font> = {
    name: 'Calibri',
    size: 10,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };
  const borderStyle: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };

  // Sheet 1: Christmas Day Gift Tracker
  const ws = workbook.addWorksheet('Christmas Day Tracker', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  ws.columns = [
    { header: 'No.', key: 'no', width: 6 },
    { header: 'Recipient', key: 'recipient', width: 22 },
    { header: 'Family Group', key: 'group', width: 24 },
    { header: 'Wishlist Gift', key: 'gift', width: 32 },
    { header: 'Specifications', key: 'specs', width: 28 },
    { header: 'Unit Price', key: 'unitPrice', width: 14 },
    { header: 'Qty', key: 'qty', width: 8 },
    { header: 'Total Cost', key: 'totalCost', width: 15 },
    { header: 'Budget (₱500)', key: 'budget', width: 15 },
    { header: 'Excess', key: 'excess', width: 15 },
    { header: 'Picked By', key: 'picker', width: 22 },
    { header: 'Fulfillment Status', key: 'fulfillment', width: 22 },
    { header: 'Organizer Outcome', key: 'outcome', width: 20 },
    { header: 'Organizer Notes', key: 'notes', width: 36 },
    { header: 'Last Updated (PHT)', key: 'updatedAt', width: 26 },
  ];

  const headerRow = ws.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = borderStyle;
  });

  records.forEach((r, idx) => {
    const pickerName = r.pickerId ? rosterById.get(r.pickerId)?.name ?? r.pickerId : 'Unassigned';
    const row = ws.addRow({
      no: idx + 1,
      recipient: sanitizeExcelStringCell(r.recipientName),
      group: sanitizeExcelStringCell(r.familyGroupName),
      gift: sanitizeExcelStringCell(r.hasWishlist ? r.giftName ?? '—' : 'Not Submitted'),
      specs: sanitizeExcelStringCell(r.hasWishlist ? r.specifications ?? '—' : '—'),
      unitPrice: r.unitPrice,
      qty: r.quantity,
      totalCost: r.totalCost,
      budget: r.budget,
      excess: r.excess,
      picker: sanitizeExcelStringCell(pickerName),
      fulfillment: getFulfillmentStatusLabel(r.fulfillmentStatus),
      outcome: getOrganizerOutcomeLabel(r.organizerOutcome),
      notes: sanitizeExcelStringCell(r.notes || ''),
      updatedAt: r.updatedAt ? formatPhilippineTimestamp(r.updatedAt) : 'Not yet updated',
    });

    row.height = 24;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.border = borderStyle;
      cell.alignment = { vertical: 'middle', wrapText: true };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      if (colNumber === 1 || colNumber === 7 || colNumber === 12 || colNumber === 13) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      }
      if (colNumber === 6 || colNumber === 8 || colNumber === 9 || colNumber === 10) {
        cell.numFmt = PHP_CURRENCY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  const lastDataRow = Math.max(1, records.length + 1);
  const lastColLetter = ws.getColumn(ws.columns.length).letter;
  ws.autoFilter = `A1:${lastColLetter}${lastDataRow}`;

  // Sheet 2: Summary
  const summary = computeChristmasTrackerSummary(records);
  const wsSummary = workbook.addWorksheet('Summary');
  wsSummary.columns = [
    { width: 32 },
    { width: 16 },
    { width: 42 },
  ];

  const titleRow = wsSummary.addRow(['MONITO MONITA 2026 — CHRISTMAS DAY TRACKER SUMMARY', '', '']);
  titleRow.height = 30;
  wsSummary.mergeCells('A1:C1');
  titleRow.getCell(1).fill = headerFill;
  titleRow.getCell(1).font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  titleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

  const subRow = wsSummary.addRow([`Generated: ${generatedAtFormatted}`, '', 'Organizer Confidential Backup']);
  subRow.height = 20;
  wsSummary.mergeCells('A2:C2');
  subRow.getCell(1).font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };
  subRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

  wsSummary.addRow([]);
  const sumHead = wsSummary.addRow(['Metric', 'Count', 'Description']);
  sumHead.height = 24;
  sumHead.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const metrics: [string, number, string][] = [
    ['Total Recipients', summary.totalRecipients, 'All registered Monito Monita 2026 participants'],
    ['Assigned Pickers', summary.assignedPickers, 'Recipients with an assigned picker'],
    ['Unassigned Recipients', summary.unassignedRecipients, 'Recipients not yet assigned a picker'],
    ['Pending Outcomes', summary.pendingOutcomes, 'Outcome set to Pending'],
    ['Granted', summary.granted, 'Outcome set to Granted'],
    ['Rejected', summary.rejected, 'Outcome set to Rejected'],
    ['Partially Granted', summary.partiallyGranted, 'Outcome set to Partially Granted'],
    ['Needs Follow-up', summary.needsFollowup, 'Outcome set to Needs Follow-up'],
    ['Fulfilled / Received', summary.fulfilledReceived, 'Fulfillment status set to Fulfilled / Received'],
    ['Will Arrive Soon', summary.willArriveSoon, 'Fulfillment status set to Will Arrive Soon'],
    ['Unable to Fulfill', summary.unableToFulfill, 'Fulfillment status set to Unable to Fulfill'],
  ];

  metrics.forEach(([label, count, desc]) => {
    const r = wsSummary.addRow([label, count, desc]);
    r.height = 20;
    r.eachCell((cell, col) => {
      cell.border = borderStyle;
      if (col === 1) cell.font = { name: 'Calibri', size: 10, bold: true };
      if (col === 2) {
        cell.font = { name: 'Calibri', size: 10, bold: true };
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0';
      }
      if (col === 3) cell.font = { name: 'Calibri', size: 9, color: { argb: 'FF475569' } };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
