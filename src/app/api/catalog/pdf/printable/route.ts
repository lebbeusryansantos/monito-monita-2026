import { NextResponse } from 'next/server';
import { getPublicCatalogData } from '../../../../../lib/data/catalog';
import { buildPublicWishlistPdfData } from '../../../../../lib/export/generatePublicPdf';
import {
  generateOnePagePrintableWishlistPdf,
  OnePageLayoutOverflowError,
} from '../../../../../lib/export/generateOnePagePrintablePdf';

/**
 * GET /api/catalog/pdf/printable
 *
 * Publicly accessible ONE-PAGE, US Letter Portrait (8.5 × 11 in), black-and-white
 * printable PDF export of all currently approved, publicly visible wishlists.
 *
 * Security & privacy guarantees (identical to /api/catalog/pdf):
 * - Fetches live approved public catalog records through the least-privileged anonymous client.
 * - NEVER queries or exposes private organizer notes, drafts, emails, fulfillment status,
 *   secret donor assignments, or administrative metadata.
 * - Always generated fresh from current database records (`Cache-Control: no-store`).
 */
export async function GET() {
  try {
    const { participants, groups } = await getPublicCatalogData();
    const pdfData = buildPublicWishlistPdfData(participants, groups);
    const result = await generateOnePagePrintableWishlistPdf(pdfData);
    const filename = `Monito_Monita_2026_One_Page_Printable_Wishlist_${pdfData.dateStamp}.pdf`;

    return new NextResponse(result.buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': result.buffer.length.toString(),
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  } catch (err: unknown) {
    if (err instanceof OnePageLayoutOverflowError) {
      return NextResponse.json(
        {
          error: 'One-Page Limit Exceeded',
          message: err.message,
        },
        {
          status: 422,
          headers: {
            'Cache-Control': 'no-store, max-age=0',
          },
        }
      );
    }

    const message = err instanceof Error ? err.message : String(err);
    console.error('[One-Page Printable PDF Export Error]:', message);

    return NextResponse.json(
      {
        error: 'PDF Generation Failed',
        message:
          'We could not generate the one-page printable wishlist PDF right now. Please try again or use the Standard PDF.',
      },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  }
}
