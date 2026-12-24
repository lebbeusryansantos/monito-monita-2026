import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import type { PublicWishlistPdfData, PublicWishlistPdfRow } from './generatePublicPdf';

const FONT_FAMILY = 'LiberationSans';
const FONT_REGULAR_FILE = 'LiberationSans-Regular.ttf';
const FONT_BOLD_FILE = 'LiberationSans-Bold.ttf';

// US Letter Portrait dimensions in millimeters (8.5 x 11 inches = 612 x 792 pt)
const PAGE_WIDTH_MM = 215.9;
const PAGE_HEIGHT_MM = 279.4;

// Printer-safe minimal margins (~0.30 in)
const MARGIN_X_MM = 7.5;
const MARGIN_TOP_MM = 8.0;
const FOOTER_RULE_Y_MM = 268.2;
const FOOTER_TEXT_Y_MM = 272.2;
const TABLE_MAX_BOTTOM_Y_MM = FOOTER_RULE_Y_MM - 1.6;

// Strictly monochrome palette (pure neutral grayscale only — zero color)
const BLACK: [number, number, number] = [0, 0, 0];
const DARK_GRAY: [number, number, number] = [55, 55, 55];
const BORDER_GRAY: [number, number, number] = [145, 145, 145];
const ALT_ROW_GRAY: [number, number, number] = [248, 248, 248];
const WHITE: [number, number, number] = [255, 255, 255];

// Usable width = 215.9 - 2 * 7.5 = 200.9 mm
const COL_WIDTHS = {
  participant: 22.5,
  familyGroup: 34.5,
  giftAndSpecs: 85.9,
  qty: 8.5,
  unitPrice: 17.0,
  total: 17.0,
  excess: 15.5,
} as const;

interface LayoutPreset {
  name: string;
  bodyFontSize: number;
  headFontSize: number;
  cellPaddingV: number;
  cellPaddingH: number;
  headPaddingV: number;
  lineHeightFactor: number;
}

/**
 * Ordered from most spacious/legible down to compact-yet-readable minimum.
 * Never drops below 6.2pt body font so the printout remains clearly legible on paper.
 */
const READABLE_PRESETS: readonly LayoutPreset[] = [
  {
    name: 'spacious',
    bodyFontSize: 8.0,
    headFontSize: 7.8,
    cellPaddingV: 1.45,
    cellPaddingH: 1.5,
    headPaddingV: 1.8,
    lineHeightFactor: 1.16,
  },
  {
    name: 'comfortable',
    bodyFontSize: 7.6,
    headFontSize: 7.6,
    cellPaddingV: 1.25,
    cellPaddingH: 1.45,
    headPaddingV: 1.65,
    lineHeightFactor: 1.15,
  },
  {
    name: 'balanced',
    bodyFontSize: 7.2,
    headFontSize: 7.3,
    cellPaddingV: 1.05,
    cellPaddingH: 1.35,
    headPaddingV: 1.5,
    lineHeightFactor: 1.14,
  },
  {
    name: 'compact',
    bodyFontSize: 6.9,
    headFontSize: 7.0,
    cellPaddingV: 0.9,
    cellPaddingH: 1.3,
    headPaddingV: 1.35,
    lineHeightFactor: 1.12,
  },
  {
    name: 'dense',
    bodyFontSize: 6.5,
    headFontSize: 6.8,
    cellPaddingV: 0.72,
    cellPaddingH: 1.2,
    headPaddingV: 1.25,
    lineHeightFactor: 1.1,
  },
  {
    name: 'minimum-readable',
    bodyFontSize: 6.2,
    headFontSize: 6.5,
    cellPaddingV: 0.58,
    cellPaddingH: 1.15,
    headPaddingV: 1.15,
    lineHeightFactor: 1.08,
  },
];

export class OnePageLayoutOverflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OnePageLayoutOverflowError';
  }
}

export interface OnePagePrintablePdfResult {
  buffer: Buffer;
  pageCount: number;
  pageWidthInches: number;
  pageHeightInches: number;
  orientation: 'portrait';
  presetUsed: string;
  bodyFontSizePt: number;
  finalYmm: number;
  maxBottomYmm: number;
  participantCount: number;
  condensedSpecCount: number;
}

let cachedRegularBase64: string | null = null;
let cachedBoldBase64: string | null = null;

function getFontBase64Pair(): { regular: string; bold: string } {
  if (!cachedRegularBase64 || !cachedBoldBase64) {
    const fontsDir = path.join(process.cwd(), 'src', 'lib', 'export', 'fonts');
    cachedRegularBase64 = fs.readFileSync(path.join(fontsDir, FONT_REGULAR_FILE)).toString('base64');
    cachedBoldBase64 = fs.readFileSync(path.join(fontsDir, FONT_BOLD_FILE)).toString('base64');
  }
  return { regular: cachedRegularBase64, bold: cachedBoldBase64 };
}

function registerMonochromeFonts(doc: jsPDF): void {
  const { regular, bold } = getFontBase64Pair();
  doc.addFileToVFS(FONT_REGULAR_FILE, regular);
  doc.addFileToVFS(FONT_BOLD_FILE, bold);
  doc.addFont(FONT_REGULAR_FILE, FONT_FAMILY, 'normal');
  doc.addFont(FONT_BOLD_FILE, FONT_FAMILY, 'bold');
  doc.setFont(FONT_FAMILY, 'normal');
}

function formatPeso(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `₱${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function normalizeInlineText(value: string): string {
  return value
    .replace(/[\uFFFC\uFFFD\uFEFF\u200B-\u200D\u2060]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatGiftAndSpecifications(
  row: PublicWishlistPdfRow,
  maxSpecLength: number | null
): { text: string; wasCondensed: boolean } {
  const giftName = normalizeInlineText(row.giftName);
  const rawSpecs = normalizeInlineText(row.specifications);
  const hasMeaningfulSpecs = rawSpecs.length > 0 && rawSpecs !== '—' && rawSpecs !== '-';

  if (!hasMeaningfulSpecs) {
    return { text: giftName, wasCondensed: false };
  }

  // Avoid echoing identical spec text if the participant typed the exact same string in both fields
  if (rawSpecs.toLowerCase() === giftName.toLowerCase()) {
    return { text: giftName, wasCondensed: false };
  }

  let specsDisplay = rawSpecs;
  let wasCondensed = false;

  if (maxSpecLength !== null && specsDisplay.length > maxSpecLength) {
    const sliceEnd = Math.max(20, maxSpecLength - 1);
    const trimmed = specsDisplay.slice(0, sliceEnd).replace(/\s+\S*$/, '').trim();
    specsDisplay = `${trimmed || specsDisplay.slice(0, sliceEnd)}… [see Standard PDF]`;
    wasCondensed = true;
  }

  return {
    text: `${giftName} — ${specsDisplay}`,
    wasCondensed,
  };
}

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: {
    finalY?: number;
  };
}

function renderOnePageAttempt(
  data: PublicWishlistPdfData,
  rows: readonly PublicWishlistPdfRow[],
  preset: LayoutPreset,
  maxSpecLength: number | null
): {
  doc: jsPDF;
  pageCount: number;
  finalY: number;
  condensedSpecCount: number;
} {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  }) as JsPdfWithAutoTable;

  registerMonochromeFonts(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 215.9 mm
  const rightEdge = pageWidth - MARGIN_X_MM;

  // Compact Monochrome Document Header
  const titleY = MARGIN_TOP_MM + 3.2;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BLACK);
  doc.text('Monito Monita 2026 — One-Page Printable Wishlist', MARGIN_X_MM, titleY);

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...DARK_GRAY);
  const generatedLabel = `Generated: ${data.generatedAtFormatted}`;
  doc.text(generatedLabel, rightEdge - doc.getTextWidth(generatedLabel), titleY);

  const subtitleY = titleY + 3.9;
  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(...BLACK);
  doc.text(
    `${rows.length} Approved Wishlists across ${data.totalGroupsWithWishlists} Family Groups  •  Budget: ₱500.00/member (excess shouldered by recipient)  •  Confirm before buying.`,
    MARGIN_X_MM,
    subtitleY
  );

  const headerRuleY = subtitleY + 1.9;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.45);
  doc.line(MARGIN_X_MM, headerRuleY, rightEdge, headerRuleY);

  let condensedSpecCount = 0;
  const tableBody: RowInput[] = [];

  if (rows.length === 0) {
    tableBody.push([
      {
        content: 'No approved wishlists have been submitted yet.',
        colSpan: 7,
        styles: {
          font: FONT_FAMILY,
          halign: 'center',
          textColor: DARK_GRAY,
          fontSize: preset.bodyFontSize,
          cellPadding: 6,
        },
      },
    ]);
  } else {
    for (const item of rows) {
      const formattedGift = formatGiftAndSpecifications(item, maxSpecLength);
      if (formattedGift.wasCondensed) {
        condensedSpecCount += 1;
      }

      const hasExcess = item.excessAmount > 0;
      const excessText = hasExcess ? `+${formatPeso(item.excessAmount)}` : formatPeso(0);

      tableBody.push([
        item.participantName,
        item.familyGroupName,
        formattedGift.text,
        item.quantity.toString(),
        formatPeso(item.unitPrice),
        formatPeso(item.totalPrice),
        {
          content: excessText,
          styles: {
            fontStyle: hasExcess ? 'bold' : 'normal',
            textColor: BLACK,
          },
        },
      ]);
    }
  }

  autoTable(doc, {
    startY: headerRuleY + 1.4,
    margin: {
      left: MARGIN_X_MM,
      right: MARGIN_X_MM,
      top: MARGIN_TOP_MM,
      bottom: PAGE_HEIGHT_MM - FOOTER_RULE_Y_MM + 1.5,
    },
    tableWidth: PAGE_WIDTH_MM - MARGIN_X_MM * 2,
    showHead: 'firstPage',
    rowPageBreak: 'avoid',
    theme: 'grid',
    head: [
      [
        'Participant',
        'Family Group',
        'Gift Item / Specifications',
        'Qty.',
        'Unit Price',
        'Total',
        'Excess',
      ],
    ],
    body: tableBody,
    styles: {
      font: FONT_FAMILY,
      fontSize: preset.bodyFontSize,
      textColor: BLACK,
      fillColor: WHITE,
      lineColor: BORDER_GRAY,
      lineWidth: 0.18,
      cellPadding: {
        top: preset.cellPaddingV,
        bottom: preset.cellPaddingV,
        left: preset.cellPaddingH,
        right: preset.cellPaddingH,
      },
      valign: 'top',
      overflow: 'linebreak',
      // Slight tightening keeps wrapped gift lines cohesive without crowding
      minCellHeight: 0,
    },
    alternateRowStyles: {
      fillColor: ALT_ROW_GRAY,
    },
    headStyles: {
      font: FONT_FAMILY,
      fontStyle: 'bold',
      fontSize: preset.headFontSize,
      fillColor: WHITE,
      textColor: BLACK,
      lineColor: BLACK,
      lineWidth: 0.25,
      halign: 'left',
      valign: 'middle',
      cellPadding: {
        top: preset.headPaddingV,
        bottom: preset.headPaddingV,
        left: preset.cellPaddingH,
        right: preset.cellPaddingH,
      },
    },
    columnStyles: {
      0: { cellWidth: COL_WIDTHS.participant, fontStyle: 'bold', halign: 'left' },
      1: { cellWidth: COL_WIDTHS.familyGroup, halign: 'left' },
      2: { cellWidth: COL_WIDTHS.giftAndSpecs, halign: 'left' },
      3: { cellWidth: COL_WIDTHS.qty, halign: 'center' },
      4: { cellWidth: COL_WIDTHS.unitPrice, halign: 'right' },
      5: { cellWidth: COL_WIDTHS.total, fontStyle: 'bold', halign: 'right' },
      6: { cellWidth: COL_WIDTHS.excess, halign: 'right' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'head') {
        if (hookData.column.index === 3) {
          hookData.cell.styles.halign = 'center';
        } else if (hookData.column.index >= 4) {
          hookData.cell.styles.halign = 'right';
        }
      }
    },
    willDrawPage: () => {
      doc.setLineHeightFactor(preset.lineHeightFactor);
    },
    didDrawCell: (hookData) => {
      // Crisp black underline beneath header row for unmistakable monochrome hierarchy
      if (hookData.section === 'head') {
        doc.setDrawColor(...BLACK);
        doc.setLineWidth(0.45);
        doc.line(
          hookData.cell.x,
          hookData.cell.y + hookData.cell.height,
          hookData.cell.x + hookData.cell.width,
          hookData.cell.y + hookData.cell.height
        );
      }
    },
  });

  const pageCount = doc.getNumberOfPages();
  const finalY = doc.lastAutoTable?.finalY ?? headerRuleY + 2;

  // Compact Monochrome Footer on Page 1
  doc.setPage(1);
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X_MM, FOOTER_RULE_Y_MM, rightEdge, FOOTER_RULE_Y_MM);

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...DARK_GRAY);
  const footerLeft =
    condensedSpecCount > 0
      ? `Monito Monita 2026 • Public Printable Wishlist • Generated ${data.generatedAtFormatted} • Long specs marked […] — see Standard PDF for full text.`
      : `Monito Monita 2026 • Public Printable Wishlist (B&W US Letter) • Generated ${data.generatedAtFormatted}`;
  doc.text(footerLeft, MARGIN_X_MM, FOOTER_TEXT_Y_MM);

  doc.setFont(FONT_FAMILY, 'bold');
  doc.setTextColor(...BLACK);
  const pageLabel = 'Page 1 of 1';
  doc.text(pageLabel, rightEdge - doc.getTextWidth(pageLabel), FOOTER_TEXT_Y_MM);

  return { doc, pageCount, finalY, condensedSpecCount };
}

/**
 * Generates the strictly ONE-PAGE, US Letter Portrait (8.5 × 11 in), black-and-white
 * printable wishlist PDF from the exact same approved public dataset as the Standard PDF.
 *
 * Guarantees:
 * - Always US Letter Portrait (215.9 × 279.4 mm / 612 × 792 pt).
 * - Strictly 1 page maximum — automatically chooses the largest readable typography
 *   preset that fits completely within printable bounds.
 * - Never omits participants, never uses colored ink/backgrounds, and never silently
 *   truncates specifications.
 * - Throws `OnePageLayoutOverflowError` if all readable presets still cannot fit on 1 page.
 */
export async function generateOnePagePrintableWishlistPdf(
  data: PublicWishlistPdfData
): Promise<OnePagePrintablePdfResult> {
  const allRows: PublicWishlistPdfRow[] = data.groups.flatMap((grp) => grp.items);

  // Pass 1: Fit 100% full, untruncated gift items and specifications on 1 page
  for (const preset of READABLE_PRESETS) {
    const attempt = renderOnePageAttempt(data, allRows, preset, null);
    if (attempt.pageCount === 1 && attempt.finalY <= TABLE_MAX_BOTTOM_Y_MM) {
      const buffer = Buffer.from(attempt.doc.output('arraybuffer'));
      return {
        buffer,
        pageCount: attempt.pageCount,
        pageWidthInches: 8.5,
        pageHeightInches: 11,
        orientation: 'portrait',
        presetUsed: preset.name,
        bodyFontSizePt: preset.bodyFontSize,
        finalYmm: Number(attempt.finalY.toFixed(2)),
        maxBottomYmm: TABLE_MAX_BOTTOM_Y_MM,
        participantCount: allRows.length,
        condensedSpecCount: 0,
      };
    }
  }

  // Pass 2 (fallback for future extraordinarily long specifications):
  // Keep every participant and full gift name intact, explicitly mark only overly long specs.
  const minReadablePreset = READABLE_PRESETS[READABLE_PRESETS.length - 1];
  for (const specCap of [95, 70, 50]) {
    const attempt = renderOnePageAttempt(data, allRows, minReadablePreset, specCap);
    if (attempt.pageCount === 1 && attempt.finalY <= TABLE_MAX_BOTTOM_Y_MM) {
      const buffer = Buffer.from(attempt.doc.output('arraybuffer'));
      return {
        buffer,
        pageCount: attempt.pageCount,
        pageWidthInches: 8.5,
        pageHeightInches: 11,
        orientation: 'portrait',
        presetUsed: `${minReadablePreset.name}-condensed-${specCap}`,
        bodyFontSizePt: minReadablePreset.bodyFontSize,
        finalYmm: Number(attempt.finalY.toFixed(2)),
        maxBottomYmm: TABLE_MAX_BOTTOM_Y_MM,
        participantCount: allRows.length,
        condensedSpecCount: attempt.condensedSpecCount,
      };
    }
  }

  throw new OnePageLayoutOverflowError(
    'The current wishlist entries cannot fit legibly onto a single Letter-sized page without sacrificing readability. Please download the Complete Wishlist (Standard PDF) instead.'
  );
}
