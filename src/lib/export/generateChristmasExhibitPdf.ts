import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import {
  type PublicChristmasExhibitData,
  type PublicChristmasExhibitEntry,
  cleanExhibitText,
  formatExhibitGiftLine,
  formatExhibitPeso,
} from '../exhibit/christmasExhibit';

const FONT_FAMILY = 'LiberationSans';
const FONT_REGULAR_FILE = 'LiberationSans-Regular.ttf';
const FONT_BOLD_FILE = 'LiberationSans-Bold.ttf';

// US Letter Portrait dimensions in millimeters (8.5 × 11 inches = 612 × 792 pt)
const PAGE_WIDTH_MM = 215.9;
const PAGE_HEIGHT_MM = 279.4;

// Printer-safe minimal margins (~0.30 in sides, ~0.31 in top)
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

// Usable width = 215.9 - 2 * 7.5 = 200.9 mm (NO family group column; Gift — Description gets the most space)
const COL_WIDTHS = {
  recipient: 21.0,
  pickedBy: 21.0,
  giftAndDesc: 87.9,
  price: 16.5,
  excess: 15.5,
  granted: 26.5,
  paid: 12.5,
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

/**
 * Ordered from most spacious/legible down to compact-yet-readable minimum.
 * Never drops below 6.2pt body font so the printout remains clearly legible on paper.
 */
const READABLE_PRESETS: readonly ExhibitLayoutPreset[] = [
  {
    name: 'spacious',
    bodyFontSize: 8.0,
    headFontSize: 7.8,
    cellPaddingV: 1.45,
    cellPaddingH: 1.4,
    headPaddingV: 1.8,
    lineHeightFactor: 1.16,
  },
  {
    name: 'comfortable',
    bodyFontSize: 7.6,
    headFontSize: 7.5,
    cellPaddingV: 1.25,
    cellPaddingH: 1.35,
    headPaddingV: 1.65,
    lineHeightFactor: 1.15,
  },
  {
    name: 'balanced',
    bodyFontSize: 7.2,
    headFontSize: 7.2,
    cellPaddingV: 1.05,
    cellPaddingH: 1.25,
    headPaddingV: 1.45,
    lineHeightFactor: 1.13,
  },
  {
    name: 'compact',
    bodyFontSize: 6.9,
    headFontSize: 7.0,
    cellPaddingV: 0.9,
    cellPaddingH: 1.2,
    headPaddingV: 1.35,
    lineHeightFactor: 1.12,
  },
  {
    name: 'dense',
    bodyFontSize: 6.5,
    headFontSize: 6.7,
    cellPaddingV: 0.72,
    cellPaddingH: 1.1,
    headPaddingV: 1.2,
    lineHeightFactor: 1.1,
  },
  {
    name: 'minimum-readable',
    bodyFontSize: 6.2,
    headFontSize: 6.4,
    cellPaddingV: 0.58,
    cellPaddingH: 1.05,
    headPaddingV: 1.1,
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

function buildPdfGiftDescriptionCell(entry: PublicChristmasExhibitEntry): string {
  const baseLine = formatExhibitGiftLine(entry.giftName, entry.giftDescription);
  if (entry.quantity !== null && entry.quantity > 1 && entry.unitPrice !== null) {
    return `${baseLine} (${entry.quantity} × ${formatExhibitPeso(entry.unitPrice)})`;
  }
  return baseLine;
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

  // Compact Monochrome Header
  const titleY = MARGIN_TOP_MM + 3.2;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...BLACK);
  doc.text('Monito Monita 2026 — Family Christmas Gift Exchange Exhibit', MARGIN_X_MM, titleY);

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
    `${data.totalParticipants} Participants  •  Budget: ₱500.00/member  •  Granted: Gift given  •  Paid: Excess settled`,
    MARGIN_X_MM,
    subtitleY
  );

  const headerRuleY = subtitleY + 1.9;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.45);
  doc.line(MARGIN_X_MM, headerRuleY, rightEdge, headerRuleY);

  const tableBody: RowInput[] = data.entries.map((entry) => {
    const hasExcess = (entry.excessAmount ?? 0) > 0;

    return [
      cleanExhibitText(entry.recipientName),
      cleanExhibitText(entry.pickedByName),
      buildPdfGiftDescriptionCell(entry),
      formatExhibitPeso(entry.totalPrice),
      {
        content: formatExhibitPeso(entry.excessAmount),
        styles: {
          fontStyle: hasExcess ? 'bold' : 'normal',
          textColor: hasExcess ? BLACK : DARK_GRAY,
        },
      },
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
    ];
  });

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
      ['Recipient', 'Picked By', 'Gift — Description', 'Price', 'Excess', 'Granted', 'Paid'],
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
      2: { cellWidth: COL_WIDTHS.giftAndDesc, halign: 'left' },
      3: { cellWidth: COL_WIDTHS.price, fontStyle: 'bold', halign: 'right' },
      4: { cellWidth: COL_WIDTHS.excess, halign: 'right' },
      5: { cellWidth: COL_WIDTHS.granted, halign: 'center' },
      6: { cellWidth: COL_WIDTHS.paid, halign: 'center' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'head') {
        if (hookData.column.index === 3 || hookData.column.index === 4) {
          hookData.cell.styles.halign = 'right';
        } else if (hookData.column.index === 5 || hookData.column.index === 6) {
          hookData.cell.styles.halign = 'center';
        }
      }
    },
    willDrawPage: () => {
      doc.setLineHeightFactor(preset.lineHeightFactor);
    },
    didDrawCell: (hookData) => {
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

  // Compact Monochrome Footer
  doc.setPage(1);
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X_MM, FOOTER_RULE_Y_MM, rightEdge, FOOTER_RULE_Y_MM);

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...DARK_GRAY);
  doc.text(
    `Monito Monita 2026 • Family Christmas Gift Exchange Exhibit (B&W US Letter) • Generated ${data.generatedAtFormatted}`,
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
 * Christmas 2026 Exhibit PDF including Recipient, Picked By, Gift — Description,
 * Price, Excess, Granted, and Paid.
 *
 * Guarantees:
 * - Always US Letter Portrait (612 × 792 pt / 8.5 × 11 in).
 * - Strictly 1 page maximum with zero participant omissions or silent truncation.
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
    'The expanded Christmas 2026 Exhibit entries could not fit legibly onto a single Letter-sized page without sacrificing readability.'
  );
}
