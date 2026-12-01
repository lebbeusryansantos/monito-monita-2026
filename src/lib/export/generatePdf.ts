import 'server-only';
import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import { ExportReportData, ExportParticipantRow } from './exportData';

const PDF_FONT_FAMILY = 'Geist';
const PDF_FONT_FILE = 'Geist-Regular.ttf';

// Strictly black-and-white ink palette for monochrome printing
const BLACK: [number, number, number] = [0, 0, 0];
const WHITE: [number, number, number] = [255, 255, 255];

let cachedFontBase64: string | null = null;

/**
 * Loads the SIL OFL Geist-Regular.ttf TrueType font (which includes native Unicode
 * glyph support for ₱ U+20B1, ñ U+00F1, • U+2022, and — U+2014) and caches it in memory.
 */
function getUnicodeFontBase64(): string {
  if (cachedFontBase64) return cachedFontBase64;

  const fontPath = path.join(process.cwd(), 'src', 'lib', 'export', 'fonts', 'Geist-Regular.ttf');
  cachedFontBase64 = fs.readFileSync(fontPath).toString('base64');
  return cachedFontBase64;
}

function registerUnicodeFont(doc: jsPDF): void {
  const fontBase64 = getUnicodeFontBase64();
  doc.addFileToVFS(PDF_FONT_FILE, fontBase64);
  doc.addFont(PDF_FONT_FILE, PDF_FONT_FAMILY, 'normal');
  doc.addFont(PDF_FONT_FILE, PDF_FONT_FAMILY, 'bold');
  doc.setFont(PDF_FONT_FAMILY, 'normal');
}

function formatCurrency(val: number | null | undefined): string {
  if (val === null || val === undefined) return '—';
  if (val < 0) {
    return `-₱${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₱${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Generates a strictly black-and-white, printer-friendly PDF wishlist report.
 * - Short Bond / US Letter (8.5 × 11 in, landscape: 279.4mm × 215.9mm) with printer-safe margins.
 * - Pure black text and crisp horizontal/grid dividers on white background (zero colored/gray fills).
 * - Compact layout optimized for paper conservation while preserving readable font sizes.
 * - Embedded Unicode font for reliable ₱ (U+20B1) rendering, explicit ORIGINAL / EDITED / LATE labels,
 *   individual PHT submission & participant-edit timestamps, and official deadline footnote.
 */
export async function generateOfficialWishlistPdf(data: ExportReportData): Promise<Buffer> {
  // Short Bond / US Letter Landscape: 11 × 8.5 inches (279.4mm × 215.9mm)
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'letter',
  });

  // Register Unicode TrueType font for reliable ₱ (U+20B1) & ñ (U+00F1) rendering
  registerUnicodeFont(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 279.4mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 215.9mm
  const sideMargin = 10.7; // Printer-safe margin (~0.42 in); usable table width = 258.0mm

  // Compact Black-and-White Page 1 Title Header (white background, black text & crisp rule)
  doc.setTextColor(...BLACK);
  doc.setDrawColor(...BLACK);

  doc.setFont(PDF_FONT_FAMILY, 'bold');
  doc.setFontSize(11.5);
  doc.text('MONITO MONITA 2026 — OFFICIAL WISHLIST REPORT', sideMargin, 10.5);

  doc.setFont(PDF_FONT_FAMILY, 'normal');
  doc.setFontSize(7.2);
  const headerRightText = `Generated: ${data.generatedAtFormatted}  |  Budget Cap: ₱500.00/member`;
  doc.text(headerRightText, pageWidth - sideMargin - doc.getTextWidth(headerRightText), 10.5);

  // Subtle subtitle line
  doc.setFontSize(7);
  doc.text(
    'FOR HEAD ORGANIZER & SECRETARY USE ONLY  •  CONFIDENTIAL  •  Official Deadline: Dec 20, 2026 at 11:59:59 PM PHT',
    sideMargin,
    14.5
  );

  // Solid black divider rule beneath header
  doc.setLineWidth(0.55);
  doc.line(sideMargin, 16.2, pageWidth - sideMargin, 16.2);

  // Compact Single-Line Summary Strip (white background, crisp black top/bottom border)
  const lateCount = data.participants.filter((p) => p.isLate).length;
  const editedCount = data.participants.filter((p) => p.isEdited).length;
  const summaryText =
    `Roster: ${data.totals.totalParticipants}  |  Submitted: ${data.totals.totalSubmitted}  |  Awaiting: ${data.totals.totalMissing}  |  Late: ${lateCount}  |  Edited: ${editedCount}  |  Rate: ${(data.totals.submissionRate * 100).toFixed(1)}%  |  Total Cost: ${formatCurrency(data.totals.totalCost)}  |  Subsidized: ${formatCurrency(data.totals.totalSubsidy)}  |  Excess: ${formatCurrency(data.totals.totalExcess)}`;

  doc.setFont(PDF_FONT_FAMILY, 'bold');
  doc.setFontSize(7);
  doc.text(summaryText, sideMargin, 20.5);

  doc.setLineWidth(0.3);
  doc.line(sideMargin, 22.3, pageWidth - sideMargin, 22.3);

  // Group participants by family group
  const groupedParticipants = new Map<string, ExportParticipantRow[]>();
  data.groups.forEach((g) => groupedParticipants.set(g.code, []));

  data.participants.forEach((p) => {
    const list = groupedParticipants.get(p.familyGroupCode);
    if (list) {
      list.push(p);
    } else {
      groupedParticipants.set(p.familyGroupCode, [p]);
    }
  });

  // Build table rows with crisp black-and-white family group headers (12 columns total)
  const tableBody: RowInput[] = [];
  const groupHeaderRowIndices = new Set<number>();

  data.groups.forEach((g) => {
    const members = groupedParticipants.get(g.code) || [];
    if (members.length === 0) return;

    const groupRowIndex = tableBody.length;
    groupHeaderRowIndices.add(groupRowIndex);

    // Group Heading Row (pure white fill, bold black text, strong top/bottom black dividers drawn in didDrawCell)
    tableBody.push([
      {
        content: `${g.code}: ${g.name.toUpperCase()}  —  ${members.length} Members (${g.submittedWishlists} Submitted, ${g.missingWishlists} Awaiting)`,
        colSpan: 12,
        styles: {
          font: PDF_FONT_FAMILY,
          fillColor: WHITE,
          textColor: BLACK,
          fontStyle: 'bold',
          halign: 'left',
          fontSize: 7.6,
          cellPadding: { top: 2.0, bottom: 1.6, left: 1.8, right: 1.8 },
          lineColor: BLACK,
          lineWidth: 0.25,
        },
      },
    ]);

    members.forEach((p) => {
      const isSubmitted = p.wishlistStatus === 'Submitted';

      // Clear text-only status labels (monochrome friendly):
      // - Distinguishes ORIGINAL vs EDITED
      // - Shows LATE for late submissions
      // - Shows both [LATE] [EDITED] simultaneously when a late submission is also participant-edited
      let giftCellText: string;
      if (isSubmitted) {
        const statusTags: string[] = [];
        if (p.isLate) statusTags.push('[LATE]');
        statusTags.push(p.isEdited ? '[EDITED]' : '[ORIGINAL]');
        const baseName = p.isSurprise ? `${p.giftName} (Surprise)` : p.giftName;
        giftCellText = `${baseName} ${statusTags.join(' ')}`;
      } else {
        giftCellText =
          p.submissionTiming === 'Overdue'
            ? '— [OVERDUE — NOT SUBMITTED]'
            : '— [NOT SUBMITTED]';
      }

      // Specifications & Procurement combined compactly
      let specsText = '—';
      if (isSubmitted) {
        const parts: string[] = [];
        if (p.isSurprise) parts.push('[Kahit ano / Surprise]');
        if (p.specifications && p.specifications !== '—') parts.push(`Specs: ${p.specifications}`);
        if (p.procurementSource && p.procurementSource !== '—') parts.push(`Source: ${p.procurementSource}`);
        specsText = parts.length > 0 ? parts.join('\n') : '—';
      }

      // Individual Submission Timestamp (PHT), with distinct participant-edit line if edited
      let timingCellText = '—';
      if (isSubmitted) {
        const submittedLine =
          p.submittedAtFormatted && p.submittedAtFormatted !== '—'
            ? p.submittedAtFormatted
            : '—';
        if (p.isEdited && p.editedAtFormatted && p.editedAtFormatted !== '—') {
          timingCellText = `${submittedLine}\nEdited: ${p.editedAtFormatted}`;
        } else {
          timingCellText = submittedLine;
        }
      }

      // Fulfillment text
      let fulfillmentText = '—';
      if (isSubmitted) {
        if (p.fulfillmentStatus === 'Granted') fulfillmentText = 'GRANTED';
        else if (p.fulfillmentStatus === 'Not Granted') fulfillmentText = 'NOT GRANTED';
        else fulfillmentText = 'PENDING';
      }

      const rowItem: RowInput = [
        p.no.toString(),
        p.name,
        giftCellText,
        isSubmitted ? formatCurrency(p.unitPrice) : '—',
        isSubmitted ? (p.quantity ?? 1).toString() : '—',
        isSubmitted ? formatCurrency(p.totalCost) : '—',
        isSubmitted ? formatCurrency(p.excess) : '—',
        specsText,
        isSubmitted && p.notes !== '—' ? p.notes : '—',
        timingCellText,
        fulfillmentText,
        p.pickedBy || '—',
      ];
      tableBody.push(rowItem);
    });
  });

  // Table Column Configuration (Total width = 258.0mm; 10.7mm left/right margins on 279.4mm US Letter landscape)
  autoTable(doc, {
    startY: 24.2,
    margin: { left: sideMargin, right: sideMargin, top: 13.5, bottom: 14 },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    theme: 'grid',
    tableLineColor: BLACK,
    tableLineWidth: 0.25,
    styles: {
      font: PDF_FONT_FAMILY,
      fillColor: WHITE,
      textColor: BLACK,
      lineColor: BLACK,
      lineWidth: 0.2,
    },
    head: [
      [
        'No.',
        'Name',
        'Desired Gift & Status',
        'Unit Price',
        'Qty',
        'Total Cost',
        'Excess',
        'Specs & Procurement',
        'Notes for Buyer',
        'Submitted (PHT)',
        'Granted?',
        'Picked By',
      ],
    ],
    headStyles: {
      font: PDF_FONT_FAMILY,
      fillColor: WHITE,
      textColor: BLACK,
      fontStyle: 'bold',
      fontSize: 7,
      halign: 'center',
      valign: 'middle',
      cellPadding: { top: 1.6, bottom: 1.6, left: 1.4, right: 1.4 },
      lineColor: BLACK,
      lineWidth: 0.25,
    },
    body: tableBody,
    bodyStyles: {
      font: PDF_FONT_FAMILY,
      fillColor: WHITE,
      textColor: BLACK,
      fontSize: 6.8,
      cellPadding: { top: 1.2, bottom: 1.2, left: 1.4, right: 1.4 },
      valign: 'middle',
      lineColor: BLACK,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: WHITE,
    },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center' }, // No.
      1: { cellWidth: 21, fontStyle: 'bold' }, // Name
      2: { cellWidth: 40 }, // Desired Gift & Status ([LATE] / [EDITED] / [ORIGINAL])
      3: { cellWidth: 16, halign: 'right' }, // Unit Price
      4: { cellWidth: 7, halign: 'center' }, // Qty
      5: { cellWidth: 16, halign: 'right', fontStyle: 'bold' }, // Total Cost
      6: { cellWidth: 16, halign: 'right' }, // Excess
      7: { cellWidth: 40 }, // Specs & Procurement
      8: { cellWidth: 32 }, // Notes for Buyer
      9: { cellWidth: 31 }, // Submitted (PHT) (+ Edited time if edited)
      10: { cellWidth: 15, halign: 'center' }, // Granted?
      11: { cellWidth: 17 }, // Picked By
    },
    didDrawCell: (hookData) => {
      // Emphasize bottom border of column headers for crisp print separation
      if (hookData.section === 'head') {
        doc.setDrawColor(...BLACK);
        doc.setLineWidth(0.5);
        doc.line(
          hookData.cell.x,
          hookData.cell.y + hookData.cell.height,
          hookData.cell.x + hookData.cell.width,
          hookData.cell.y + hookData.cell.height
        );
      }

      // Emphasize strong black top & bottom horizontal divider lines on family group headings
      if (hookData.section === 'body' && groupHeaderRowIndices.has(hookData.row.index)) {
        doc.setDrawColor(...BLACK);
        doc.setLineWidth(0.6);
        doc.line(
          hookData.cell.x,
          hookData.cell.y,
          hookData.cell.x + hookData.cell.width,
          hookData.cell.y
        );
        doc.setLineWidth(0.45);
        doc.line(
          hookData.cell.x,
          hookData.cell.y + hookData.cell.height,
          hookData.cell.x + hookData.cell.width,
          hookData.cell.y + hookData.cell.height
        );
      }
    },
    didDrawPage: () => {
      // Compact monochrome running header on pages 2+ (white background, black text, crisp rule)
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      if (currentPage > 1) {
        doc.setTextColor(...BLACK);
        doc.setDrawColor(...BLACK);
        doc.setFont(PDF_FONT_FAMILY, 'bold');
        doc.setFontSize(8);
        doc.text('MONITO MONITA 2026 — OFFICIAL WISHLIST REPORT (ORGANIZER USE)', sideMargin, 8.8);

        doc.setFont(PDF_FONT_FAMILY, 'normal');
        doc.setFontSize(7);
        const genText = `Generated: ${data.generatedAtFormatted}`;
        doc.text(genText, pageWidth - sideMargin - doc.getTextWidth(genText), 8.8);

        doc.setLineWidth(0.4);
        doc.line(sideMargin, 10.6, pageWidth - sideMargin, 10.6);
      }
    },
  });

  // Second pass: Add crisp black-and-white deadline footnote & page numbering on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont(PDF_FONT_FAMILY, 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...BLACK);
    doc.setDrawColor(...BLACK);

    // Clear black horizontal divider line above footer (non-overlapping with bottom margin 14mm)
    doc.setLineWidth(0.35);
    doc.line(sideMargin, pageHeight - 11.2, pageWidth - sideMargin, pageHeight - 11.2);

    // Line 1: Official Deadline Footnote & Monochrome Status Legend
    doc.text(
      'Official Submission Deadline: Sunday, December 20, 2026, at 11:59:59 PM PHT (Asia/Manila). Status Labels: [ORIGINAL] unedited, [EDITED] participant-modified, [LATE] submitted after deadline.',
      sideMargin,
      pageHeight - 7.8
    );

    // Line 2: Report metadata & Page X of Y
    doc.text(
      'Monito Monita 2026 • Official Organizer Report • Subsidized Cap: ₱500.00 • Final purchase receipt governs actual excess payable',
      sideMargin,
      pageHeight - 4.4
    );

    doc.setFont(PDF_FONT_FAMILY, 'bold');
    const pageText = `Page ${i} of ${totalPages}`;
    doc.text(pageText, pageWidth - sideMargin - doc.getTextWidth(pageText), pageHeight - 4.4);
  }

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
