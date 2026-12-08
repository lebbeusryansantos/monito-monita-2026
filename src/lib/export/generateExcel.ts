import 'server-only';
import ExcelJS from 'exceljs';
import { ExportReportData } from './exportData';

const PHP_CURRENCY_FORMAT = '"₱"#,##0.00;[Red]-"₱"#,##0.00;"₱"0.00';

/**
 * Generates an editable 4-sheet Excel workbook (.xlsx) using ExcelJS.
 * Sheets:
 * 1. Official Wishlist (all 31 participants with formulas and frozen headers)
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
    { header: 'Unit Price (PHP)', key: 'price', width: 17 },
    { header: 'Quantity', key: 'qty', width: 11 },
    { header: 'Total Cost (PHP)', key: 'totalCost', width: 18 },
    { header: 'Subsidy Budget (PHP)', key: 'subsidy', width: 20 },
    { header: 'Excess (PHP)', key: 'excess', width: 18 },
    { header: 'Technical Specifications', key: 'specs', width: 32 },
    { header: 'Procurement Source', key: 'source', width: 28 },
    { header: 'Additional Notes for Buyer', key: 'notes', width: 32 },
    { header: 'Fulfillment Status', key: 'fulfillment', width: 22 },
    { header: 'Picked By (Donor)', key: 'pickedBy', width: 24 },
    { header: 'Submission Timing', key: 'submissionTiming', width: 20 },
    { header: 'Edit Status', key: 'editStatus', width: 15 },
    { header: 'Submitted At (PHT)', key: 'submittedAt', width: 26 },
    { header: 'Last Edited At (PHT)', key: 'editedAt', width: 26 },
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
      price: unitPriceVal,
      qty: quantityVal,
      totalCost: isSubmitted
        ? { formula: `IF(E${rowNumber}="Submitted", G${rowNumber}*H${rowNumber}, "")`, result: totalCostResult }
        : '',
      subsidy: isSubmitted
        ? { formula: `IF(E${rowNumber}="Submitted", 500, "")`, result: subsidyResult }
        : '',
      excess: isSubmitted
        ? { formula: `IF(E${rowNumber}="Submitted", MAX(0, I${rowNumber}-J${rowNumber}), "")`, result: excessResult }
        : '',
      specs: isSubmitted ? p.specifications : '—',
      source: isSubmitted ? p.procurementSource : '—',
      notes: isSubmitted ? p.notes : '—',
      fulfillment: p.fulfillmentStatus,
      pickedBy: p.pickedBy || '',
      submissionTiming: p.submissionTiming,
      editStatus: p.editStatus,
      submittedAt: isSubmitted ? p.submittedAtFormatted : '—',
      editedAt: isSubmitted && p.isEdited ? p.editedAtFormatted : '—',
    });

    row.height = 24;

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

      // Column formatting: center align No (1), Group Code (2), Status (5), Qty (8), Submission Timing (17), Edit Status (18)
      if (
        colNumber === 1 ||
        colNumber === 2 ||
        colNumber === 5 ||
        colNumber === 8 ||
        colNumber === 17 ||
        colNumber === 18
      ) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      }

      // Currency formatting for Price (7), Total Cost (9), Subsidy (10), Excess (11)
      if (colNumber === 7 || colNumber === 9 || colNumber === 10 || colNumber === 11) {
        cell.numFmt = PHP_CURRENCY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  // Enable dynamic auto filter covering all header columns (including Column Q Submission Timing through last column) and all data rows
  const lastDataRow = Math.max(1, data.participants.length + 1);
  const lastWishlistColLetter = wsWishlist.getColumn(wsWishlist.columns.length).letter;
  wsWishlist.autoFilter = `A1:${lastWishlistColLetter}${lastDataRow}`;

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
      formula: `COUNTA('Official Wishlist'!D2:D${lastDataRow})`,
      result: data.totals.totalParticipants,
      format: '#,##0',
      note: 'Total family members in registered roster',
    },
    {
      metric: 'Total Wishlists Submitted',
      formula: `COUNTIF('Official Wishlist'!E2:E${lastDataRow}, "Submitted")`,
      result: data.totals.totalSubmitted,
      format: '#,##0',
      note: 'Participants with active gift wishlists',
    },
    {
      metric: 'Total Participants Without Wishlists',
      formula: `COUNTIF('Official Wishlist'!E2:E${lastDataRow}, "Not Submitted")`,
      result: data.totals.totalMissing,
      format: '#,##0',
      note: 'Awaiting submission (deadline: Dec 13, 2026 11:59 PM PHT)',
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
      formula: `SUM('Official Wishlist'!I2:I${lastDataRow})`,
      result: data.totals.totalCost,
      format: PHP_CURRENCY_FORMAT,
      note: 'Sum of all submitted wishlist total costs',
    },
    {
      metric: 'Total Subsidy Budget (Submitted)',
      formula: `SUM('Official Wishlist'!J2:J${lastDataRow})`,
      result: data.totals.totalSubsidy,
      format: PHP_CURRENCY_FORMAT,
      note: '₱500 per submitted participant',
    },
    {
      metric: 'Total Excess Shouldered',
      formula: `SUM('Official Wishlist'!K2:K${lastDataRow})`,
      result: data.totals.totalExcess,
      format: PHP_CURRENCY_FORMAT,
      note: 'Sum of per-participant excess over ₱500',
    },
    {
      metric: 'Gifts Granted on Revelation Day',
      formula: `COUNTIF('Official Wishlist'!O2:O${lastDataRow}, "Granted")`,
      result: data.totals.totalFulfilled,
      format: '#,##0',
      note: 'Confidential fulfillment audit verified',
    },
    {
      metric: 'Unfulfilled / Pending Gifts',
      formula: `COUNTIF('Official Wishlist'!O2:O${lastDataRow}, "Pending Verification") + COUNTIF('Official Wishlist'!O2:O${lastDataRow}, "Not Granted")`,
      result: data.totals.totalUnfulfilled,
      format: '#,##0',
      note: 'Pending verification on exchange day',
    },
    {
      metric: 'Late Submissions',
      formula: `COUNTIF('Official Wishlist'!Q2:Q${lastDataRow}, "Late")`,
      result: data.totals.totalLate,
      format: '#,##0',
      note: 'Submitted after Dec 13, 2026 11:59:59 PM PHT',
    },
    {
      metric: 'Edited Wishlists',
      formula: `COUNTIF('Official Wishlist'!R2:R${lastDataRow}, "Edited")`,
      result: data.totals.totalEdited,
      format: '#,##0',
      note: 'Modified by participant after initial submission',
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
    { header: 'Total Excess (PHP)', key: 'excess', width: 24 },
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
      count: { formula: `COUNTIF('Official Wishlist'!$B$2:$B$${lastDataRow}, A${rowNumber})`, result: g.totalParticipants },
      submitted: {
        formula: `COUNTIFS('Official Wishlist'!$B$2:$B$${lastDataRow}, A${rowNumber}, 'Official Wishlist'!$E$2:$E$${lastDataRow}, "Submitted")`,
        result: g.submittedWishlists,
      },
      missing: {
        formula: `COUNTIFS('Official Wishlist'!$B$2:$B$${lastDataRow}, A${rowNumber}, 'Official Wishlist'!$E$2:$E$${lastDataRow}, "Not Submitted")`,
        result: g.missingWishlists,
      },
      cost: {
        formula: `SUMIF('Official Wishlist'!$B$2:$B$${lastDataRow}, A${rowNumber}, 'Official Wishlist'!$I$2:$I$${lastDataRow})`,
        result: g.totalCost,
      },
      subsidy: {
        formula: `SUMIF('Official Wishlist'!$B$2:$B$${lastDataRow}, A${rowNumber}, 'Official Wishlist'!$J$2:$J$${lastDataRow})`,
        result: g.totalSubsidy,
      },
      excess: {
        formula: `SUMIF('Official Wishlist'!$B$2:$B$${lastDataRow}, A${rowNumber}, 'Official Wishlist'!$K$2:$K$${lastDataRow})`,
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
    { header: 'Submission Timing', key: 'submissionTiming', width: 20 },
    { header: 'Edit Status', key: 'editStatus', width: 15 },
    { header: 'Submitted At (PHT)', key: 'submittedAt', width: 26 },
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
      submissionTiming: p.submissionTiming,
      editStatus: p.editStatus,
      submittedAt: isSubmitted ? p.submittedAtFormatted : '—',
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
      if (colNumber === 1 || colNumber === 4 || colNumber === 10 || colNumber === 13 || colNumber === 14) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
      if (colNumber === 6 || colNumber === 7) {
        cell.numFmt = PHP_CURRENCY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  const lastTrackingColLetter = wsTracking.getColumn(wsTracking.columns.length).letter;
  wsTracking.autoFilter = `A1:${lastTrackingColLetter}${lastDataRow}`;

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
