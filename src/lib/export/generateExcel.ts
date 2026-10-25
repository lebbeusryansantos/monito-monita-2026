import 'server-only';
import ExcelJS from 'exceljs';
import { ExportReportData } from './exportData';

const PHP_CURRENCY_FORMAT = '"₱"#,##0.00;[Red]-"₱"#,##0.00;"₱"0.00';

/**
 * Generates an editable 4-sheet Excel workbook (.xlsx) using ExcelJS.
 * Sheets:
 * 1. Official Wishlist (all 29 participants with formulas and frozen headers)
 * 2. Summary (aggregate statistics and budget audit)
 * 3. Group Summary (11 family groups with formulas and reconciliation)
 * 4. Organizer Tracking (Revelation Day event tracking snapshot)
 */
export async function generateOfficialWishlistExcel(data: ExportReportData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Monito Monita 2026 Organizer System';
  workbook.lastModifiedBy = 'Monito Monita 2026 Head Organizer';
  workbook.created = new Date();
  workbook.modified = new Date();

  const headerFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F4C3A' }, // Dark spruce green #0f4c3a
  };

  const headerFont: Partial<ExcelJS.Font> = {
    name: 'Calibri',
    size: 11,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };

  const borderStyle: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };

  // ============================================================================
  // SHEET 1: Official Wishlist
  // ============================================================================
  const wsWishlist = workbook.addWorksheet('Official Wishlist', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsWishlist.columns = [
    { header: 'No.', key: 'no', width: 7 },
    { header: 'Group Code', key: 'groupCode', width: 14 },
    { header: 'Family Group', key: 'groupName', width: 24 },
    { header: 'Participant Name', key: 'name', width: 22 },
    { header: 'Wishlist Status', key: 'status', width: 16 },
    { header: 'Desired Gift', key: 'gift', width: 36 },
    { header: 'Picture', key: 'picture', width: 14 },
    { header: 'Unit Price (PHP)', key: 'price', width: 17 },
    { header: 'Quantity', key: 'qty', width: 11 },
    { header: 'Total Cost (PHP)', key: 'totalCost', width: 18 },
    { header: 'Subsidy Budget (PHP)', key: 'subsidy', width: 20 },
    { header: 'Excess / Remaining Budget (PHP)', key: 'excess', width: 28 },
    { header: 'Technical Specifications', key: 'specs', width: 32 },
    { header: 'Procurement Source', key: 'source', width: 28 },
    { header: 'Additional Notes for Buyer', key: 'notes', width: 32 },
    { header: 'Fulfillment Status', key: 'fulfillment', width: 22 },
    { header: 'Picked By (Donor)', key: 'pickedBy', width: 24 },
  ];

  // Style header row
  const headerRow1 = wsWishlist.getRow(1);
  headerRow1.height = 28;
  headerRow1.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });

  // Populate data rows (Rows 2 to 30)
  data.participants.forEach((p, index) => {
    const rowNumber = index + 2;
    const isSubmitted = p.wishlistStatus === 'Submitted';

    // Build row values
    const unitPriceVal = isSubmitted && p.unitPrice !== null ? p.unitPrice : null;
    const quantityVal = isSubmitted && p.quantity !== null ? p.quantity : null;
    const totalCostResult = isSubmitted && p.totalCost !== null ? p.totalCost : null;
    const subsidyResult = isSubmitted ? 500 : null;
    const excessResult = isSubmitted && p.excess !== null ? p.excess : null;

    const row = wsWishlist.addRow({
      no: p.no,
      groupCode: p.familyGroupCode,
      groupName: p.familyGroupName,
      name: p.name,
      status: p.wishlistStatus,
      gift: isSubmitted ? (p.isSurprise ? `${p.giftName} (Surprise)` : p.giftName) : '—',
      picture: p.imageBuffer ? '' : (isSubmitted && p.imageUrl ? '[Image]' : '—'),
      price: unitPriceVal,
      qty: quantityVal,
      totalCost: isSubmitted
        ? { formula: `IF(E${rowNumber}="Submitted", H${rowNumber}*I${rowNumber}, "")`, result: totalCostResult }
        : '',
      subsidy: isSubmitted
        ? { formula: `IF(E${rowNumber}="Submitted", 500, "")`, result: subsidyResult }
        : '',
      excess: isSubmitted
        ? { formula: `IF(E${rowNumber}="Submitted", J${rowNumber}-K${rowNumber}, "")`, result: excessResult }
        : '',
      specs: isSubmitted ? p.specifications : '—',
      source: isSubmitted ? p.procurementSource : '—',
      notes: isSubmitted ? p.notes : '—',
      fulfillment: p.fulfillmentStatus,
      pickedBy: p.pickedBy || '',
    });

    row.height = 46;

    // Embed actual image thumbnail if available
    if (p.imageBuffer) {
      try {
        const imageId = workbook.addImage({
          buffer: p.imageBuffer as any,
          extension: (p.imageFormat || 'jpeg') as 'jpeg' | 'png',
        });
        wsWishlist.addImage(imageId, {
          tl: { col: 6.15, row: rowNumber - 1 + 0.1 },
          ext: { width: 48, height: 48 },
          editAs: 'oneCell',
        });
      } catch (imgErr) {
        console.warn(`[Excel Export] Failed to embed image thumbnail for ${p.participantId}:`, imgErr);
      }
    }

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.border = borderStyle;
      cell.alignment = { vertical: 'middle', wrapText: true };

      // Alternating row background
      if (index % 2 === 1) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }

      // Column formatting
      if (colNumber === 1 || colNumber === 2 || colNumber === 5 || colNumber === 7 || colNumber === 9) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      }

      // Currency formatting for Price (8), Total Cost (10), Subsidy (11), Excess (12)
      if (colNumber === 8 || colNumber === 10 || colNumber === 11 || colNumber === 12) {
        cell.numFmt = PHP_CURRENCY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  // Enable auto filter on all participant rows
  wsWishlist.autoFilter = 'A1:Q30';

  // ============================================================================
  // SHEET 2: Summary
  // ============================================================================
  const wsSummary = workbook.addWorksheet('Summary');
  wsSummary.columns = [
    { width: 38 },
    { width: 24 },
    { width: 44 },
  ];

  // Title Banner
  const titleRow = wsSummary.addRow(['MONITO MONITA 2026 — EVENT SUMMARY & AUDIT', '', '']);
  titleRow.height = 32;
  wsSummary.mergeCells('A1:C1');
  titleRow.getCell(1).fill = headerFill;
  titleRow.getCell(1).font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

  // Subtitle
  const subRow = wsSummary.addRow([`Report Generated: ${data.generatedAtFormatted}`, '', 'Official 2026 Roster Snapshot']);
  subRow.height = 20;
  wsSummary.mergeCells('A2:C2');
  subRow.getCell(1).font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };
  subRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

  wsSummary.addRow([]); // Blank spacer

  // Metrics Table Header
  const summaryHeader = wsSummary.addRow(['Metric / Category', 'Value', 'Calculation / Formula Source']);
  summaryHeader.height = 24;
  summaryHeader.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' }, // Slate-800
    };
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const summaryMetrics = [
    {
      metric: 'Total Official Participants',
      formula: "COUNTA('Official Wishlist'!D2:D30)",
      result: data.totals.totalParticipants,
      format: '#,##0',
      note: 'Total family members in registered roster',
    },
    {
      metric: 'Total Wishlists Submitted',
      formula: 'COUNTIF(\'Official Wishlist\'!E2:E30, "Submitted")',
      result: data.totals.totalSubmitted,
      format: '#,##0',
      note: 'Participants with active gift wishlists',
    },
    {
      metric: 'Total Participants Without Wishlists',
      formula: 'COUNTIF(\'Official Wishlist\'!E2:E30, "Not Submitted")',
      result: data.totals.totalMissing,
      format: '#,##0',
      note: 'Awaiting submission before lockout',
    },
    {
      metric: 'Wishlist Submission Rate',
      formula: 'B6/B5',
      result: data.totals.submissionRate,
      format: '0.0%',
      note: 'Submitted / Total Official Participants',
    },
    {
      metric: 'Total Expected Gift Cost',
      formula: "SUM('Official Wishlist'!J2:J30)",
      result: data.totals.totalCost,
      format: PHP_CURRENCY_FORMAT,
      note: 'Sum of all submitted wishlist total costs',
    },
    {
      metric: 'Total Subsidy Budget (Submitted)',
      formula: "SUM('Official Wishlist'!K2:K30)",
      result: data.totals.totalSubsidy,
      format: PHP_CURRENCY_FORMAT,
      note: '₱500 per submitted participant',
    },
    {
      metric: 'Total Excess / Remaining Budget',
      formula: "SUM('Official Wishlist'!L2:L30)",
      result: data.totals.totalExcess,
      format: PHP_CURRENCY_FORMAT,
      note: 'Net excess shouldered by recipients',
    },
    {
      metric: 'Gifts Granted on Revelation Day',
      formula: 'COUNTIF(\'Official Wishlist\'!P2:P30, "Granted")',
      result: data.totals.totalFulfilled,
      format: '#,##0',
      note: 'Confidential fulfillment audit verified',
    },
    {
      metric: 'Unfulfilled / Pending Gifts',
      formula: 'COUNTIF(\'Official Wishlist\'!P2:P30, "Pending Verification") + COUNTIF(\'Official Wishlist\'!P2:P30, "Not Granted")',
      result: data.totals.totalUnfulfilled,
      format: '#,##0',
      note: 'Pending verification on exchange day',
    },
  ];

  summaryMetrics.forEach((m) => {
    const row = wsSummary.addRow([m.metric, { formula: m.formula, result: m.result }, m.note]);
    row.height = 22;
    row.eachCell((cell, colNumber) => {
      cell.border = borderStyle;
      cell.alignment = { vertical: 'middle' };
      if (colNumber === 1) cell.font = { bold: true };
      if (colNumber === 2) {
        cell.numFmt = m.format;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
      if (colNumber === 3) {
        cell.font = { italic: true, size: 9, color: { argb: 'FF64748B' } };
      }
    });
  });

  // ============================================================================
  // SHEET 3: Group Summary
  // ============================================================================
  const wsGroup = workbook.addWorksheet('Group Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsGroup.columns = [
    { header: 'Group Code', key: 'code', width: 14 },
    { header: 'Group Name', key: 'name', width: 26 },
    { header: 'Number of Participants', key: 'count', width: 24 },
    { header: 'Submitted Wishlists', key: 'submitted', width: 22 },
    { header: 'Missing Wishlists', key: 'missing', width: 20 },
    { header: 'Total Wishlist Cost (PHP)', key: 'cost', width: 26 },
    { header: 'Total Subsidy Budget (PHP)', key: 'subsidy', width: 26 },
    { header: 'Total Excess / Remaining (PHP)', key: 'excess', width: 30 },
  ];

  const groupHeaderRow = wsGroup.getRow(1);
  groupHeaderRow.height = 28;
  groupHeaderRow.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });

  data.groups.forEach((g, index) => {
    const rowNumber = index + 2;
    const row = wsGroup.addRow({
      code: g.code,
      name: g.name,
      count: { formula: `COUNTIF('Official Wishlist'!$B$2:$B$30, A${rowNumber})`, result: g.totalParticipants },
      submitted: {
        formula: `COUNTIFS('Official Wishlist'!$B$2:$B$30, A${rowNumber}, 'Official Wishlist'!$E$2:$E$30, "Submitted")`,
        result: g.submittedWishlists,
      },
      missing: {
        formula: `COUNTIFS('Official Wishlist'!$B$2:$B$30, A${rowNumber}, 'Official Wishlist'!$E$2:$E$30, "Not Submitted")`,
        result: g.missingWishlists,
      },
      cost: {
        formula: `SUMIF('Official Wishlist'!$B$2:$B$30, A${rowNumber}, 'Official Wishlist'!$J$2:$J$30)`,
        result: g.totalCost,
      },
      subsidy: {
        formula: `SUMIF('Official Wishlist'!$B$2:$B$30, A${rowNumber}, 'Official Wishlist'!$K$2:$K$30)`,
        result: g.totalSubsidy,
      },
      excess: {
        formula: `SUMIF('Official Wishlist'!$B$2:$B$30, A${rowNumber}, 'Official Wishlist'!$L$2:$L$30)`,
        result: g.totalExcess,
      },
    });

    row.height = 22;
    row.eachCell((cell, colNumber) => {
      cell.border = borderStyle;
      cell.alignment = { vertical: 'middle' };
      if (colNumber === 1 || colNumber === 3 || colNumber === 4 || colNumber === 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
      if (colNumber >= 6) {
        cell.numFmt = PHP_CURRENCY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  // Reconciled Total Row at bottom of Group Summary
  const lastGroupRow = data.groups.length + 1;
  const totalRowNumber = lastGroupRow + 1;
  const totalGroupRow = wsGroup.addRow({
    code: 'TOTAL',
    name: 'All 11 Family Groups',
    count: { formula: `SUM(C2:C${lastGroupRow})`, result: data.totals.totalParticipants },
    submitted: { formula: `SUM(D2:D${lastGroupRow})`, result: data.totals.totalSubmitted },
    missing: { formula: `SUM(E2:E${lastGroupRow})`, result: data.totals.totalMissing },
    cost: { formula: `SUM(F2:F${lastGroupRow})`, result: data.totals.totalCost },
    subsidy: { formula: `SUM(G2:G${lastGroupRow})`, result: data.totals.totalSubsidy },
    excess: { formula: `SUM(H2:H${lastGroupRow})`, result: data.totals.totalExcess },
  });

  totalGroupRow.height = 26;
  totalGroupRow.eachCell((cell, colNumber) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFEF08A' }, // Amber accent fill
    };
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF713F12' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF713F12' } },
      bottom: { style: 'double', color: { argb: 'FF713F12' } },
    };
    cell.alignment = { vertical: 'middle' };
    if (colNumber === 1 || colNumber === 3 || colNumber === 4 || colNumber === 5) {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    }
    if (colNumber >= 6) {
      cell.numFmt = PHP_CURRENCY_FORMAT;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    }
  });

  // ============================================================================
  // SHEET 4: Organizer Tracking (Revelation Day Event Audit)
  // ============================================================================
  const wsTracking = workbook.addWorksheet('Organizer Tracking', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsTracking.columns = [
    { header: 'No.', key: 'no', width: 7 },
    { header: 'Participant Name', key: 'name', width: 22 },
    { header: 'Family Group', key: 'group', width: 22 },
    { header: 'Wishlist Status', key: 'status', width: 16 },
    { header: 'Desired Gift', key: 'gift', width: 34 },
    { header: 'Total Cost (PHP)', key: 'cost', width: 17 },
    { header: 'Excess (PHP)', key: 'excess', width: 16 },
    { header: 'Assigned Donor (Picked By)', key: 'pickedBy', width: 26 },
    { header: 'Gift Acquired / Brought?', key: 'acquired', width: 24 },
    { header: 'Granted on Dec 25?', key: 'granted', width: 22 },
    { header: 'Recipient Signature / Verification', key: 'signature', width: 30 },
    { header: 'Organizer Audit Notes', key: 'notes', width: 32 },
  ];

  const trackingHeader = wsTracking.getRow(1);
  trackingHeader.height = 28;
  trackingHeader.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF78350F' }, // Warm amber-brown header #78350f
    };
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });

  data.participants.forEach((p, index) => {
    const isSubmitted = p.wishlistStatus === 'Submitted';
    const row = wsTracking.addRow({
      no: p.no,
      name: p.name,
      group: p.familyGroupName,
      status: p.wishlistStatus,
      gift: isSubmitted ? p.giftName : '—',
      cost: isSubmitted && p.totalCost !== null ? p.totalCost : null,
      excess: isSubmitted && p.excess !== null ? p.excess : null,
      pickedBy: p.pickedBy || '',
      acquired: '', // Blank for physical check on the day
      granted: isSubmitted ? p.fulfillmentStatus : '—',
      signature: '', // Blank for physical sign-off
      notes: p.fulfillmentNotes || '',
    });

    row.height = 24;
    row.eachCell((cell, colNumber) => {
      cell.border = borderStyle;
      cell.alignment = { vertical: 'middle' };
      if (index % 2 === 1) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFDF8F6' },
        };
      }
      if (colNumber === 1 || colNumber === 4 || colNumber === 10) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
      if (colNumber === 6 || colNumber === 7) {
        cell.numFmt = PHP_CURRENCY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
