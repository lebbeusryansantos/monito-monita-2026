import 'server-only';
import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import { ExportReportData, ExportParticipantRow } from './exportData';

const PDF_FONT_FAMILY = 'Geist';
const PDF_FONT_FILE = 'Geist-Regular.ttf';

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
 * Generates an official, print-friendly PDF wishlist report.
 * Landscape A4 orientation, embedded Unicode font for reliable ₱ rendering,
 * EDITED & LATE indicators, individual PHT submission timestamps, and deadline footnote.
 */
export async function generateOfficialWishlistPdf(data: ExportReportData): Promise<Buffer> {
  // A4 Landscape: 297mm width, 210mm height
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Register Unicode TrueType font for reliable ₱ (U+20B1) & ñ (U+00F1) rendering
  registerUnicodeFont(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Document Title & Header Banner
  doc.setFillColor(15, 76, 58); // Dark spruce green #0f4c3a
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Title Text
  doc.setFont(PDF_FONT_FAMILY, 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('MONITO MONITA 2026 — OFFICIAL WISHLIST REPORT', 14, 9);

  doc.setFontSize(8);
  doc.setFont(PDF_FONT_FAMILY, 'normal');
  doc.setTextColor(250, 204, 21); // Amber / Gold #facc15
  doc.text('FOR HEAD ORGANIZER & SECRETARY USE ONLY • STRICTLY CONFIDENTIAL', 14, 15);

  doc.setTextColor(220, 235, 230);
  doc.text(
    `Generated: ${data.generatedAtFormatted}  |  Subsidized Budget: ₱500.00 per participant`,
    14,
    20
  );

  // Summary Metrics Bar
  doc.setFillColor(245, 243, 238);
  doc.rect(10, 27, pageWidth - 20, 9, 'F');
  doc.setDrawColor(220, 215, 205);
  doc.rect(10, 27, pageWidth - 20, 9, 'S');

  doc.setFontSize(7.2);
  doc.setFont(PDF_FONT_FAMILY, 'bold');
  doc.setTextColor(30, 41, 59);
  const lateCount = data.participants.filter((p) => p.isLate).length;
  const editedCount = data.participants.filter((p) => p.isEdited).length;
  const lateNote = lateCount > 0 ? `  •  Late: ${lateCount}` : '';
  const editedNote = editedCount > 0 ? `  •  Edited: ${editedCount}` : '';
  const summaryText = `Roster: ${data.totals.totalParticipants} Members  •  Submitted: ${data.totals.totalSubmitted}  •  Awaiting: ${data.totals.totalMissing}${lateNote}${editedNote}  •  Rate: ${(data.totals.submissionRate * 100).toFixed(1)}%  •  Total Cost: ₱${data.totals.totalCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}  •  Excess Shouldered: ₱${data.totals.totalExcess.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  doc.text(summaryText, 14, 33);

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

  // Build table rows with group banner headers (12 columns total)
  const tableBody: RowInput[] = [];

  data.groups.forEach((g) => {
    const members = groupedParticipants.get(g.code) || [];
    if (members.length === 0) return;

    // Group Header Banner Row (spans all 12 columns)
    tableBody.push([
      {
        content: `${g.code}: ${g.name.toUpperCase()} (${members.length} Participants — ${g.submittedWishlists} Submitted, ${g.missingWishlists} Missing)`,
        colSpan: 12,
        styles: {
          font: PDF_FONT_FAMILY,
          fillColor: [254, 240, 138], // Bright yellow/amber banner #fef08a
          textColor: [113, 63, 18], // Dark brown/amber text
          fontStyle: 'bold',
          halign: 'left',
          fontSize: 8,
          cellPadding: 2,
        },
      },
    ]);

    members.forEach((p) => {
      const isSubmitted = p.wishlistStatus === 'Submitted';

      // Build clear status tags without losing LATE when also EDITED
      let giftCellText: string;
      if (isSubmitted) {
        const statusTags: string[] = [];
        if (p.isLate) statusTags.push('[LATE]');
        if (p.isEdited) statusTags.push('[EDITED]');
        const baseName = p.isSurprise ? `${p.giftName} (Surprise)` : p.giftName;
        giftCellText = statusTags.length > 0 ? `${baseName} ${statusTags.join(' ')}` : baseName;
      } else {
        giftCellText =
          p.submissionTiming === 'Overdue'
            ? '— [Overdue — Not Submitted]'
            : '— [Wishlist Not Submitted]';
      }

      // Specifications & Procurement combined cleanly
      let specsText = '—';
      if (isSubmitted) {
        const parts: string[] = [];
        if (p.isSurprise) parts.push('[Kahit ano / Surprise]');
        if (p.specifications && p.specifications !== '—') parts.push(`Specs: ${p.specifications}`);
        if (p.procurementSource && p.procurementSource !== '—') parts.push(`Source: ${p.procurementSource}`);
        specsText = parts.length > 0 ? parts.join('\n') : '—';
      }

      // Individual Submission Timestamp (PHT), with distinct Last Edited line if edited by participant
      let timingCellText = '—';
      if (isSubmitted) {
        const submittedLine = p.submittedAtFormatted && p.submittedAtFormatted !== '—'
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

  // Table Column Configuration (Total width = 277mm; 10mm left/right margins on 297mm A4 landscape)
  autoTable(doc, {
    startY: 38,
    margin: { left: 10, right: 10, top: 24, bottom: 18 },
    showHead: 'everyPage',
    theme: 'grid',
    styles: {
      font: PDF_FONT_FAMILY,
    },
    head: [
      [
        'No.',
        'Name',
        'Desired Gift',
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
      fillColor: [15, 76, 58], // Dark spruce green #0f4c3a
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7,
      halign: 'center',
      valign: 'middle',
      cellPadding: 1.8,
    },
    body: tableBody,
    bodyStyles: {
      font: PDF_FONT_FAMILY,
      fontSize: 6.5,
      textColor: [30, 41, 59],
      cellPadding: 1.8,
      valign: 'middle',
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // Subtle alternating rows
    },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center' }, // No.
      1: { cellWidth: 22, fontStyle: 'bold' }, // Name
      2: { cellWidth: 40 }, // Desired Gift (+ [LATE] / [EDITED])
      3: { cellWidth: 17, halign: 'right' }, // Unit Price
      4: { cellWidth: 8, halign: 'center' }, // Qty
      5: { cellWidth: 17, halign: 'right', fontStyle: 'bold' }, // Total Cost
      6: { cellWidth: 17, halign: 'right' }, // Excess
      7: { cellWidth: 42 }, // Specs & Procurement
      8: { cellWidth: 34 }, // Notes for Buyer
      9: { cellWidth: 33 }, // Submitted (PHT) (+ Edited time if edited)
      10: { cellWidth: 20, halign: 'center' }, // Granted on Day
      11: { cellWidth: 20 }, // Picked By
    },
    didDrawPage: () => {
      // Top header banner on pages 2+
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      if (currentPage > 1) {
        doc.setFillColor(15, 76, 58);
        doc.rect(0, 0, pageWidth, 12, 'F');
        doc.setFont(PDF_FONT_FAMILY, 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);
        doc.text('MONITO MONITA 2026 — OFFICIAL WISHLIST REPORT (ORGANIZER USE)', 14, 8);
        doc.setFont(PDF_FONT_FAMILY, 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(250, 204, 21);
        const genText = `Generated: ${data.generatedAtFormatted}`;
        doc.text(genText, pageWidth - 10 - doc.getTextWidth(genText), 8);
      }
    },
  });

  // Second pass: Add deadline footnote & page count cleanly on every page (non-overlapping with bottom margin 18mm)
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont(PDF_FONT_FAMILY, 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(71, 85, 105);

    // Subtle divider line above footnote
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(10, pageHeight - 13.5, pageWidth - 10, pageHeight - 13.5);

    // Line 1: Official Deadline Footnote
    doc.text(
      'Official Submission Deadline: Sunday, December 20, 2026, at 11:59:59 PM PHT (Asia/Manila). Late entries remain accepted ([LATE]); participant edits are marked ([EDITED]).',
      10,
      pageHeight - 9.5
    );

    // Line 2: Report metadata & Page X of Y
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Monito Monita 2026 • Official Organizer Report • Subsidized Cap: ₱500.00 • Final purchase receipt governs actual excess payable',
      10,
      pageHeight - 5.5
    );

    const pageText = `Page ${i} of ${totalPages}`;
    doc.text(pageText, pageWidth - 10 - doc.getTextWidth(pageText), pageHeight - 5.5);
  }

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
