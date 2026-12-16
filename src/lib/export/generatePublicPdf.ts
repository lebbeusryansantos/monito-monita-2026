import 'server-only';
import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import type { FamilyGroup, Participant } from '../../types';

const PDF_FONT_FAMILY = 'Geist';
const PDF_FONT_FILE = 'Geist-Regular.ttf';

// Tasteful festive, high-contrast palette (readable on screens, tablets, phones, and paper)
const EVERGREEN: [number, number, number] = [15, 76, 58];
const CHARCOAL: [number, number, number] = [28, 25, 23];
const MUTED: [number, number, number] = [100, 94, 86];
const CREAM_GROUP_BG: [number, number, number] = [247, 243, 235];
const TABLE_HEADER_BG: [number, number, number] = [15, 76, 58];
const WHITE: [number, number, number] = [255, 255, 255];
const BORDER_SUBTLE: [number, number, number] = [214, 206, 194];
const AMBER_INK: [number, number, number] = [146, 64, 14];

let cachedFontBase64: string | null = null;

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

function formatPeso(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `₱${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatManilaGeneratedAt(date: Date): { formatted: string; dateStamp: string } {
  const formatted =
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date) + ' PHT';

  const dateStamp = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  return { formatted, dateStamp };
}

/**
 * Strictly public-safe wishlist row for the public Complete Wishlist PDF.
 * NEVER includes organizer notes, private drafts, fulfillment status, pickedBy, emails,
 * or any administrative/internal fields.
 */
export interface PublicWishlistPdfRow {
  rowNumber: number;
  participantName: string;
  familyGroupCode: string;
  familyGroupName: string;
  giftName: string;
  /** Participant-provided gift specifications ONLY (never private organizer notes). */
  specifications: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  excessAmount: number;
  excessResponsible: string;
}

export interface PublicWishlistPdfGroup {
  code: string;
  name: string;
  items: PublicWishlistPdfRow[];
}

export interface PublicWishlistPdfData {
  generatedAtFormatted: string;
  dateStamp: string;
  totalApprovedWishlists: number;
  totalGroupsWithWishlists: number;
  groups: PublicWishlistPdfGroup[];
}

/**
 * Projects ONLY approved, publicly visible wishlists into a strictly sanitized structure
 * suitable for the public Complete Wishlist PDF.
 */
export function buildPublicWishlistPdfData(
  participants: readonly Participant[],
  groups: readonly FamilyGroup[],
  now: Date = new Date()
): PublicWishlistPdfData {
  const { formatted, dateStamp } = formatManilaGeneratedAt(now);

  const grouped: PublicWishlistPdfGroup[] = [];
  let rowCounter = 0;

  const groupOrder = [...groups].sort((a, b) => a.code.localeCompare(b.code));
  const handledGroupIds = new Set<string>();

  for (const grp of groupOrder) {
    handledGroupIds.add(grp.id);
    const members = participants.filter(
      (p) =>
        p.groupId === grp.id &&
        Boolean(p.activeWishlist) &&
        p.activeWishlist?.status === 'approved'
    );

    if (members.length === 0) continue;

    const items: PublicWishlistPdfRow[] = members.map((p) => {
      const w = p.activeWishlist!;
      rowCounter += 1;
      const unitPrice = Number.isFinite(w.unitPrice) ? Math.max(0, w.unitPrice) : 0;
      const quantity = Number.isFinite(w.quantity) && w.quantity >= 1 ? Math.floor(w.quantity) : 1;
      const totalPrice = Number.isFinite(w.totalCost) ? Math.max(0, w.totalCost) : unitPrice * quantity;
      const excessAmount = Number.isFinite(w.excess) ? Math.max(0, w.excess) : Math.max(0, totalPrice - 500);
      const specsTrimmed = typeof w.specifications === 'string' ? w.specifications.trim() : '';

      return {
        rowNumber: rowCounter,
        participantName: p.name,
        familyGroupCode: grp.code,
        familyGroupName: grp.name,
        giftName: w.isSurprise ? `${w.giftName} (Surprise)` : w.giftName,
        specifications: specsTrimmed.length > 0 ? specsTrimmed : '—',
        quantity,
        unitPrice,
        totalPrice,
        excessAmount,
        excessResponsible: excessAmount > 0 ? p.name : 'Within ₱500',
      };
    });

    grouped.push({
      code: grp.code,
      name: grp.name,
      items,
    });
  }

  // Safety net: include any approved participant whose groupId wasn't in `groups`
  const orphaned = participants.filter(
    (p) =>
      !handledGroupIds.has(p.groupId) &&
      Boolean(p.activeWishlist) &&
      p.activeWishlist?.status === 'approved'
  );
  if (orphaned.length > 0) {
    const items: PublicWishlistPdfRow[] = orphaned.map((p) => {
      const w = p.activeWishlist!;
      rowCounter += 1;
      const unitPrice = Number.isFinite(w.unitPrice) ? Math.max(0, w.unitPrice) : 0;
      const quantity = Number.isFinite(w.quantity) && w.quantity >= 1 ? Math.floor(w.quantity) : 1;
      const totalPrice = Number.isFinite(w.totalCost) ? Math.max(0, w.totalCost) : unitPrice * quantity;
      const excessAmount = Number.isFinite(w.excess) ? Math.max(0, w.excess) : Math.max(0, totalPrice - 500);
      const specsTrimmed = typeof w.specifications === 'string' ? w.specifications.trim() : '';

      return {
        rowNumber: rowCounter,
        participantName: p.name,
        familyGroupCode: p.groupId,
        familyGroupName: p.groupName,
        giftName: w.isSurprise ? `${w.giftName} (Surprise)` : w.giftName,
        specifications: specsTrimmed.length > 0 ? specsTrimmed : '—',
        quantity,
        unitPrice,
        totalPrice,
        excessAmount,
        excessResponsible: excessAmount > 0 ? p.name : 'Within ₱500',
      };
    });
    grouped.push({ code: 'OTHER', name: 'Other Family Members', items });
  }

  return {
    generatedAtFormatted: formatted,
    dateStamp,
    totalApprovedWishlists: rowCounter,
    totalGroupsWithWishlists: grouped.length,
    groups: grouped,
  };
}

/**
 * Generates the public Complete Family Wishlist PDF (US Letter Landscape).
 * - Readable on phones, tablets, desktops, and printed pages.
 * - Includes family group headings, repeated table headers, page numbers, PHT generation timestamp,
 *   full wrapping for long gift names/specifications, and rowPageBreak: 'avoid'.
 * - Strictly excludes all private organizer notes, drafts, emails, and fulfillment data.
 */
export async function generatePublicWishlistPdf(data: PublicWishlistPdfData): Promise<Buffer> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'letter',
  });

  registerUnicodeFont(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 279.4mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 215.9mm
  const sideMargin = 12; // Usable width = 255.4mm

  // Title Header on Page 1
  doc.setFont(PDF_FONT_FAMILY, 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...EVERGREEN);
  doc.text('Monito Monita 2026 — Complete Family Wishlist', sideMargin, 12.5);

  doc.setFont(PDF_FONT_FAMILY, 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  const generatedText = `Generated: ${data.generatedAtFormatted}`;
  doc.text(generatedText, pageWidth - sideMargin - doc.getTextWidth(generatedText), 12.5);

  doc.setFontSize(8.5);
  doc.setTextColor(...CHARCOAL);
  doc.text(
    `Approved Wishlists: ${data.totalApprovedWishlists} across ${data.totalGroupsWithWishlists} family groups  •  Gift Budget: ₱500.00 per member (excess shouldered by recipient)`,
    sideMargin,
    18
  );

  doc.setFontSize(7.8);
  doc.setTextColor(...AMBER_INK);
  doc.text(
    'Note: This list reflects the latest submitted wishlists. Please check with the gift recipient before purchasing, as wishlist details may change.',
    sideMargin,
    22.5
  );

  doc.setDrawColor(...EVERGREEN);
  doc.setLineWidth(0.5);
  doc.line(sideMargin, 24.8, pageWidth - sideMargin, 24.8);

  const tableBody: RowInput[] = [];

  if (data.totalApprovedWishlists === 0) {
    tableBody.push([
      {
        content: 'No approved wishlists have been submitted yet.',
        colSpan: 8,
        styles: {
          font: PDF_FONT_FAMILY,
          halign: 'center',
          textColor: MUTED,
          fontSize: 9,
          cellPadding: 8,
        },
      },
    ]);
  } else {
    for (const grp of data.groups) {
      // Family Group Banner Row
      tableBody.push([
        {
          content: `${grp.code}: ${grp.name}  —  ${grp.items.length} ${
            grp.items.length === 1 ? 'Wishlist' : 'Wishlists'
          }`,
          colSpan: 8,
          styles: {
            font: PDF_FONT_FAMILY,
            fillColor: CREAM_GROUP_BG,
            textColor: EVERGREEN,
            fontStyle: 'bold',
            halign: 'left',
            fontSize: 8.6,
            cellPadding: { top: 2.6, bottom: 2.2, left: 2.5, right: 2.5 },
            lineColor: BORDER_SUBTLE,
            lineWidth: 0.25,
          },
        },
      ]);

      for (const item of grp.items) {
        const excessCell =
          item.excessAmount > 0
            ? `+${formatPeso(item.excessAmount)}\nShouldered by: ${item.excessResponsible}`
            : `₱0.00\nWithin ₱500`;

        tableBody.push([
          item.rowNumber.toString(),
          item.participantName,
          item.giftName,
          item.specifications,
          item.quantity.toString(),
          formatPeso(item.unitPrice),
          formatPeso(item.totalPrice),
          excessCell,
        ]);
      }
    }
  }

  autoTable(doc, {
    startY: 27,
    margin: { left: sideMargin, right: sideMargin, top: 14, bottom: 16 },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    theme: 'grid',
    head: [
      [
        '#',
        'Participant',
        'Desired Gift Item',
        'Gift Specifications',
        'Qty',
        'Unit Price',
        'Total Price',
        'Excess & Shouldered By',
      ],
    ],
    body: tableBody,
    styles: {
      font: PDF_FONT_FAMILY,
      fontSize: 8.2,
      textColor: CHARCOAL,
      lineColor: BORDER_SUBTLE,
      lineWidth: 0.2,
      cellPadding: { top: 2.2, bottom: 2.2, left: 2.2, right: 2.2 },
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      font: PDF_FONT_FAMILY,
      fontStyle: 'bold',
      fontSize: 8,
      fillColor: TABLE_HEADER_BG,
      textColor: WHITE,
      halign: 'left',
      valign: 'middle',
      cellPadding: { top: 2.6, bottom: 2.6, left: 2.2, right: 2.2 },
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 30, fontStyle: 'bold' },
      2: { cellWidth: 53 },
      3: { cellWidth: 59 },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 26, halign: 'right' },
      6: { cellWidth: 27, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 39.4, halign: 'left' },
    },
  });

  // Page Footer on Every Page (Notice + Philippine Time + Page X of Y)
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...BORDER_SUBTLE);
    doc.setLineWidth(0.25);
    doc.line(sideMargin, pageHeight - 12.5, pageWidth - sideMargin, pageHeight - 12.5);

    doc.setFont(PDF_FONT_FAMILY, 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(
      `Monito Monita 2026 Public Family Wishlist  •  Generated ${data.generatedAtFormatted}  •  Check with recipient before buying as wishlists may change.`,
      sideMargin,
      pageHeight - 8
    );

    const pageLabel = `Page ${page} of ${totalPages}`;
    doc.setFont(PDF_FONT_FAMILY, 'bold');
    doc.text(pageLabel, pageWidth - sideMargin - doc.getTextWidth(pageLabel), pageHeight - 8);
  }

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
