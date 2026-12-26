import { NextResponse } from 'next/server';
import { loadPublicChristmasExhibitData } from '../../../../lib/exhibit/christmasExhibitServer';
import {
  ExhibitOnePageOverflowError,
  generateChristmasExhibitPdf,
} from '../../../../lib/export/generateChristmasExhibitPdf';

/**
 * GET /api/christmas-exhibit/pdf
 *
 * Publicly accessible ONE-PAGE, US Letter Portrait (8.5 × 11 in), black-and-white
 * printable PDF for the completed Monito Monita 2026 Christmas Exhibit.
 *
 * Security & privacy guarantees:
 * - Uses the dedicated least-privilege `loadPublicChristmasExhibitData()` projection.
 * - Excludes family groups, internal record IDs, organizer notes, private comments,
 *   drafts, emails, and organizer activity/audit logs.
 * - Always generated fresh (`Cache-Control: no-store`).
 */
export async function GET() {
  try {
    const exhibitData = await loadPublicChristmasExhibitData();
    const result = await generateChristmasExhibitPdf(exhibitData);
    const filename = `Monito_Monita_2026_Christmas_Exhibit_${exhibitData.dateStamp}.pdf`;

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
    if (err instanceof ExhibitOnePageOverflowError) {
      return NextResponse.json(
        {
          error: 'One-Page Limit Exceeded',
          message: err.message,
        },
        {
          status: 422,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        }
      );
    }

    const message = err instanceof Error ? err.message : String(err);
    console.error('[Christmas Exhibit PDF Export Error]:', message);

    return NextResponse.json(
      {
        error: 'PDF Generation Failed',
        message: 'We could not generate the Christmas 2026 Exhibit PDF right now. Please try again.',
      },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  }
}
