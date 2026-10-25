import 'server-only';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ExportReportData, ExportParticipantRow } from './exportData';

function formatCurrency(val: number | null | undefined): string {
  if (val === null || val === undefined) return '—';
  if (val < 0) {
    return `-₱${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₱${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Generates an official, print-friendly PDF wishlist report.
 * Landscape orientation, inspired by the 2025 official wishlist document.
 */
export async function generateOfficialWishlistPdf(data: ExportReportData): Promise<Buffer> {
  // A4 Landscape: 297mm width, 210mm height
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Document Title & Header Banner
  doc.setFillColor(15, 76, 58); // Dark spruce green #0f4c3a
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Title Text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('MONITO MONITA 2026 — OFFICIAL WISHLIST REPORT', 14, 9);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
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

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  const summaryText = `Roster: ${data.totals.totalParticipants} Members  •  Submitted: ${data.totals.totalSubmitted}  •  Awaiting: ${data.totals.totalMissing}  •  Submission Rate: ${(data.totals.submissionRate * 100).toFixed(1)}%  •  Total Gift Value: ₱${data.totals.totalCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}  •  Excess Shouldered: ₱${data.totals.totalExcess.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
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

  // Build table rows with group banner headers (similar to 2025 yellow banners)
  const tableBody: any[] = [];

  data.groups.forEach((g) => {
    const members = groupedParticipants.get(g.code) || [];
    if (members.length === 0) return;

    // Group Header Banner Row (spans all 12 columns)
    tableBody.push([
      {
        content: `${g.code}: ${g.name.toUpperCase()} (${members.length} Participants — ${g.submittedWishlists} Submitted, ${g.missingWishlists} Missing)`,
        colSpan: 12,
        styles: {
          fillColor: [254, 240, 138], // Bright yellow/amber banner #fef08a
          textColor: [113, 63, 18], // Dark brown/amber text
          fontStyle: 'bold',
          halign: 'left',
          fontSize: 8.5,
          cellPadding: 2,
        },
      },
    ]);

    members.forEach((p) => {
      const isSubmitted = p.wishlistStatus === 'Submitted';

      // Specifications & Procurement combined cleanly
      let specsText = '—';
      if (isSubmitted) {
        const parts: string[] = [];
        if (p.isSurprise) parts.push('[Kahit ano / Surprise]');
        if (p.specifications && p.specifications !== '—') parts.push(`Specs: ${p.specifications}`);
        if (p.procurementSource && p.procurementSource !== '—') parts.push(`Source: ${p.procurementSource}`);
        specsText = parts.length > 0 ? parts.join('\n') : '—';
      }

      // Fulfillment text
      let fulfillmentText = '—';
      if (isSubmitted) {
        if (p.fulfillmentStatus === 'Granted') fulfillmentText = 'GRANTED';
        else if (p.fulfillmentStatus === 'Not Granted') fulfillmentText = 'NOT GRANTED';
        else fulfillmentText = 'PENDING';
      }

      const rowItem: any = [
        p.no.toString(),
        p.name,
        isSubmitted
          ? p.isSurprise
            ? `${p.giftName} (Surprise)`
            : p.giftName
          : '— [Wishlist Not Submitted]',
        p.imageBuffer ? '' : (isSubmitted && p.imageUrl ? '—' : '—'),
        isSubmitted ? formatCurrency(p.unitPrice) : '—',
        isSubmitted ? (p.quantity ?? 1).toString() : '—',
        isSubmitted ? formatCurrency(p.totalCost) : '—',
        isSubmitted ? formatCurrency(p.excess) : '—',
        specsText,
        isSubmitted && p.notes !== '—' ? p.notes : '—',
        fulfillmentText,
        p.pickedBy || '—',
      ];
      rowItem._imageBuffer = p.imageBuffer || null;
      rowItem._imageFormat = p.imageFormat || 'jpeg';
      tableBody.push(rowItem);
    });
  });

  // Table Column Configuration (Total width ~ 277mm)
  autoTable(doc, {
    startY: 38,
    margin: { left: 10, right: 10, top: 25, bottom: 14 },
    showHead: 'everyPage',
    theme: 'grid',
    head: [
      [
        'No.',
        'Name',
        'Desired Gift',
        'Picture',
        'Unit Price',
        'Qty',
        'Total Cost',
        'Excess',
        'Specs & Procurement',
        'Notes for Buyer',
        'Granted on Day?',
        'Picked By',
      ],
    ],
    headStyles: {
      fillColor: [15, 76, 58], // Dark spruce green #0f4c3a
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
      valign: 'middle',
      cellPadding: 2,
    },
    body: tableBody,
    bodyStyles: {
      fontSize: 7,
      textColor: [30, 41, 59],
      cellPadding: 2,
      valign: 'middle',
      minCellHeight: 15,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // Subtle alternating rows
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' }, // No.
      1: { cellWidth: 22, fontStyle: 'bold' }, // Name
      2: { cellWidth: 40 }, // Desired Gift
      3: { cellWidth: 16, halign: 'center' }, // Picture
      4: { cellWidth: 17, halign: 'right' }, // Unit Price
      5: { cellWidth: 8, halign: 'center' }, // Qty
      6: { cellWidth: 17, halign: 'right', fontStyle: 'bold' }, // Total Cost
      7: { cellWidth: 17, halign: 'right' }, // Excess
      8: { cellWidth: 44 }, // Specs & Procurement
      9: { cellWidth: 38 }, // Notes for Buyer
      10: { cellWidth: 24, halign: 'center' }, // Granted on Day
      11: { cellWidth: 26 }, // Picked By
    },
    didDrawCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 3) {
        const rawRow = hookData.row.raw as any;
        if (rawRow && rawRow._imageBuffer) {
          const imgBuffer = rawRow._imageBuffer;
          const format = (rawRow._imageFormat || 'jpeg').toUpperCase();
          const cell = hookData.cell;
          const imgSize = Math.min(cell.width - 2, cell.height - 2, 13);
          const x = cell.x + (cell.width - imgSize) / 2;
          const y = cell.y + (cell.height - imgSize) / 2;
          try {
            doc.addImage(imgBuffer, format, x, y, imgSize, imgSize);
          } catch (err) {
            console.warn('[PDF Export] Failed to draw image thumbnail:', err);
          }
        }
      }
    },
    didDrawPage: (_data) => {
      // Top header banner on pages 2+
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      if (currentPage > 1) {
        doc.setFillColor(15, 76, 58);
        doc.rect(0, 0, pageWidth, 12, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);
        doc.text('MONITO MONITA 2026 — OFFICIAL WISHLIST REPORT (ORGANIZER USE)', 14, 8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(250, 204, 21);
        doc.text(`Generated: ${data.generatedAtFormatted}`, pageWidth - 70, 8);
      }
    },
  });

  // Second pass: Add footer with total page count on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);

    // Left footer
    doc.text(
      'Monito Monita 2026 • Official Organizer Report • Subsidized Cap: ₱500.00 • Physical Audit Snapshot',
      10,
      pageHeight - 6
    );

    // Right footer (Page X of Y)
    const pageText = `Page ${i} of ${totalPages}`;
    doc.text(pageText, pageWidth - 10 - doc.getTextWidth(pageText), pageHeight - 6);
  }

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
