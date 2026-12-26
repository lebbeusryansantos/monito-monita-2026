import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import type { PublicChristmasExhibitData } from '../exhibit/christmasExhibit';

const FONT_FAMILY = 'LiberationSans';
const FONT_REGULAR_FILE = 'LiberationSans-Regular.ttf';
const FONT_BOLD_FILE = 'LiberationSans-Bold.ttf';

// US Letter Portrait dimensions in millimeters (8.5 × 11 inches = 612 × 792 pt)
const PAGE_WIDTH_MM = 215.9;
const PAGE_HEIGHT_MM = 279.4;

// Printer-safe margins (~0.39 in sides, ~0.39 in top)
const MARGIN_X_MM = 10.0;
const MARGIN_TOP_MM = 10.0;
const FOOTER_RULE_Y_MM = 266.8;
const FOOTER_TEXT_Y_MM = 271.0;
const TABLE_MAX_BOTTOM_Y_MM = FOOTER_RULE_Y_MM - 2.0;

// Strictly monochrome palette (pure neutral grayscale only — zero color)
const BLACK: [number, number, number] = [0, 0, 0];
const DARK_GRAY: [number, number, number] = [60, 60, 60];
const BORDER_GRAY: [number, number, number] = [145, 145, 145];
const ALT_ROW_GRAY: [number, number, number] = [248, 248, 248];
const WHITE: [number, number, number] = [255, 255, 255];

// Usable width = 215.9 - 2 * 10.0 = 195.9 mm (NO family group column)
const COL_WIDTHS = {
  recipient: 58.0,
  pickedBy: 58.0,
  giftGranted: 45.9,
  excessPaid: 34.0,
} as const;

interface ExhibitLayoutPreset {
  name: string;
  bodyFontSize: number;
  headFontSize: number;
  cellPaddingV: number;
  cellPaddingH: number;
  headPaddingV: number;
  lineHeightFactor: number;
}

const READABLE_PRESETS: readonly ExhibitLayoutPreset[] = [
  {
    name: 'editorial',
    bodyFontSize: 9.2,
    headFontSize: 9.0,
    cellPaddingV: 1.7,
    cellPaddingH: 2.2,
    headPaddingV: 2.1,
    lineHeightFactor: 1.15,
  },
  {
    name: 'comfortable',
    bodyFontSize: 8.6,
    headFontSize: 8.5,
    cellPaddingV: 1.45,
    cellPaddingH: 2.0,
    headPaddingV: 1.9,
    lineHeightFactor: 1.14,
  },
  {
    name: 'balanced',
    bodyFontSize: 8.0,
    headFontSize: 8.0,
    cellPaddingV: 1.2,
    cellPaddingH: 1.8,
    headPaddingV: 1.7,
    lineHeightFactor: 1.12,
  },
  {
    name: 'compact',
    bodyFontSize: 7.4,
    headFontSize: 7.5,
    cellPaddingV: 0.95,
    cellPaddingH: 1.6,
    headPaddingV: 1.5,
    lineHeightFactor: 1.1,
  },
  {
    name: 'minimum-readable',
    bodyFontSize: 6.8,
    headFontSize: 7.0,
    cellPaddingV: 0.75,
    cellPaddingH: 1.4,
    headPaddingV: 1.3,
    lineHeightFactor: 1.08,
  },
];

export class ExhibitOnePageOverflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExhibitOnePageOverflowError';
  }
}

export interface ChristmasExhibitPdfResult {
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
}

let cachedRegularBase64: string | null = null;
let cachedBoldBase64: string | null = null;

function getFontBase64Pair(): { regular: string; bold: string } {
  if (!cachedRegularBase64 || !cachedBoldBase64) {
    cachedRegularBase64 = fs
      .readFileSync(path.join(process.cwd(), 'src', 'lib', 'export', 'fonts', FONT_REGULAR_FILE))
      .toString('base64');
    cachedBoldBase64 = fs
      .readFileSync(path.join(process.cwd(), 'src', 'lib', 'export', 'fonts', FONT_BOLD_FILE))
      .toString('base64');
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

function cleanName(value: string): string {
  return value
    .replace(/[\uFFFC\uFFFD\uFEFF\u200B-\u200D\u2060]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: {
    finalY?: number;
  };
}

function renderExhibitAttempt(
  data: PublicChristmasExhibitData,
  preset: ExhibitLayoutPreset
): { doc: jsPDF; pageCount: number; finalY: number } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  }) as JsPdfWithAutoTable;

  registerMonochromeFonts(doc);

  const rightEdge = PAGE_WIDTH_MM - MARGIN_X_MM;

  // Minimalist Monochrome Header
  const titleY = MARGIN_TOP_MM + 4.0;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...BLACK);
  doc.text('Monito Monita 2026', MARGIN_X_MM, titleY);

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...DARK_GRAY);
  const generatedLabel = `Generated: ${data.generatedAtFormatted}`;
  doc.text(generatedLabel, rightEdge - doc.getTextWidth(generatedLabel), titleY);

  const subtitleY = titleY + 4.8;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLACK);
  doc.text('Family Christmas Gift Exchange Exhibit', MARGIN_X_MM, subtitleY);

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...DARK_GRAY);
  const countLabel = `${data.totalParticipants} Participants`;
  doc.text(countLabel, rightEdge - doc.getTextWidth(countLabel), subtitleY);

  const legendY = subtitleY + 4.1;
  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...DARK_GRAY);
  doc.text(
    'Granted: The gift was successfully given.  •  Paid: The excess amount was settled.',
    MARGIN_X_MM,
    legendY
  );

  const headerRuleY = legendY + 2.2;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.5);
  doc.line(MARGIN_X_MM, headerRuleY, rightEdge, headerRuleY);

  const tableBody: RowInput[] = data.entries.map((entry) => [
    cleanName(entry.recipientName),
    cleanName(entry.pickedByName),
    {
      content: entry.giftGrantedLabel,
      styles: {
        fontStyle: entry.giftGrantedKey === 'granted' ? 'bold' : 'normal',
        textColor: entry.giftGrantedKey === 'granted' ? BLACK : DARK_GRAY,
      },
    },
    {
      content: entry.excessPaymentLabel,
      styles: {
        fontStyle: 'bold',
        textColor: BLACK,
      },
    },
  ]);

  autoTable(doc, {
    startY: headerRuleY + 2.0,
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
    head: [['Recipient', 'Gift Picked By', 'Gift Granted', 'Excess Paid']],
    body: tableBody,
    styles: {
      font: FONT_FAMILY,
      fontSize: preset.bodyFontSize,
      textColor: BLACK,
      fillColor: WHITE,
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: {
        top: preset.cellPaddingV,
        bottom: preset.cellPaddingV,
        left: preset.cellPaddingH,
        right: preset.cellPaddingH,
      },
      valign: 'middle',
      overflow: 'linebreak',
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
      0: { cellWidth: COL_WIDTHS.recipient, fontStyle: 'bold', halign: 'left' },
      1: { cellWidth: COL_WIDTHS.pickedBy, halign: 'left' },
      2: { cellWidth: COL_WIDTHS.giftGranted, halign: 'center' },
      3: { cellWidth: COL_WIDTHS.excessPaid, halign: 'center' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'head' && hookData.column.index >= 2) {
        hookData.cell.styles.halign = 'center';
      }
    },
    willDrawPage: () => {
      doc.setLineHeightFactor(preset.lineHeightFactor);
    },
    didDrawCell: (hookData) => {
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
    },
  });

  const pageCount = doc.getNumberOfPages();
  const finalY = doc.lastAutoTable?.finalY ?? headerRuleY + 2;

  // Compact Monochrome Footer
  doc.setPage(1);
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X_MM, FOOTER_RULE_Y_MM, rightEdge, FOOTER_RULE_Y_MM);

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(7.0);
  doc.setTextColor(...DARK_GRAY);
  doc.text(
    `Monito Monita 2026 • Family Christmas Gift Exchange Exhibit • Generated ${data.generatedAtFormatted}`,
    MARGIN_X_MM,
    FOOTER_TEXT_Y_MM
  );

  doc.setFont(FONT_FAMILY, 'bold');
  doc.setTextColor(...BLACK);
  const pageLabel = 'Page 1 of 1';
  doc.text(pageLabel, rightEdge - doc.getTextWidth(pageLabel), FOOTER_TEXT_Y_MM);

  return { doc, pageCount, finalY };
}

/**
 * Generates the strictly ONE-PAGE, US Letter Portrait (8.5 × 11 in), black-and-white
 * Christmas 2026 Exhibit PDF.
 *
 * Guarantees:
 * - Always US Letter Portrait (612 × 792 pt / 8.5 × 11 in).
 * - Strictly 1 page maximum with zero participant omissions or name truncation.
 * - Pure black & white only; NO family group column; NO private organizer data or audit logs.
 */
export async function generateChristmasExhibitPdf(
  data: PublicChristmasExhibitData
): Promise<ChristmasExhibitPdfResult> {
  for (const preset of READABLE_PRESETS) {
    const attempt = renderExhibitAttempt(data, preset);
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
        participantCount: data.entries.length,
      };
    }
  }

  throw new ExhibitOnePageOverflowError(
    'The Christmas 2026 Exhibit entries could not fit legibly on a single Letter-sized page.'
  );
}
