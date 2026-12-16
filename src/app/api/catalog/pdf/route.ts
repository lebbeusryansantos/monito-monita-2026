import { NextResponse } from 'next/server';
import { getPublicCatalogData } from '../../../../lib/data/catalog';
import {
  buildPublicWishlistPdfData,
  generatePublicWishlistPdf,
} from '../../../../lib/export/generatePublicPdf';

/**
 * GET /api/catalog/pdf
 *
 * Publicly accessible PDF export of all currently approved, publicly visible wishlists.
 *
 * Security & privacy guarantees:
 * - Strictly PDF only (no Excel or CSV downloads).
 * - Fetches live approved public catalog records through the least-privileged anonymous client.
 * - NEVER queries or exposes private organizer notes, drafts, emails, fulfillment status,
 *   secret donor assignments, or administrative metadata.
 * - Always generated fresh from current database records (`Cache-Control: no-store`).
 */
export async function GET() {
  try {
    const { participants, groups } = await getPublicCatalogData();
    const pdfData = buildPublicWishlistPdfData(participants, groups);
    const pdfBuffer = await generatePublicWishlistPdf(pdfData);
    const filename = `Monito_Monita_2026_Complete_Wishlist_${pdfData.dateStamp}.pdf`;

    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Public Catalog PDF Export Error]:', message);

    return NextResponse.json(
      {
        error: 'PDF Generation Failed',
        message: 'We could not generate the wishlist PDF right now. Please try again in a moment.',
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
