import { NextRequest, NextResponse } from 'next/server';
import { getOrganizerAuthSession } from '../../../../lib/auth/organizer';
import { getOfficialExportData } from '../../../../lib/export/exportData';
import { generateOfficialWishlistPdf } from '../../../../lib/export/generatePdf';
import { generateOfficialWishlistExcel } from '../../../../lib/export/generateExcel';

/**
 * GET /api/organizer/export?format=pdf|excel
 * Secure server-side route for generating official Monito Monita 2026 exports.
 * STRICTLY PROTECTED: Requires active organizer session cookie.
 */
export async function GET(request: NextRequest) {
  // 1. Enforce Server-Side Organizer Authorization
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return NextResponse.json(
      {
        error: 'Unauthorized',
        message: 'An active organizer session is required to export official wishlist reports.',
        code: 'UNAUTHORIZED',
      },
      { status: 401 }
    );
  }

  // 2. Validate requested export format
  const searchParams = request.nextUrl.searchParams;
  const format = (searchParams.get('format') || '').toLowerCase().trim();

  if (format !== 'pdf' && format !== 'excel' && format !== 'xlsx') {
    return NextResponse.json(
      {
        error: 'Bad Request',
        message: 'Invalid export format. Supported formats are "pdf" and "excel".',
        code: 'INVALID_FORMAT',
      },
      { status: 400 }
    );
  }

  try {
    // 3. Fetch unified 2026 export dataset
    const exportData = await getOfficialExportData();

    if (format === 'pdf') {
      const pdfBuffer = await generateOfficialWishlistPdf(exportData);
      const filename = `Monito_Monita_2026_Official_Wishlist_${exportData.dateStamp}.pdf`;

      return new NextResponse(pdfBuffer as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': pdfBuffer.length.toString(),
          'Cache-Control': 'private, no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      });
    }

    // Format is Excel (.xlsx)
    const excelBuffer = await generateOfficialWishlistExcel(exportData);
    const filename = `Monito_Monita_2026_Official_Wishlist_${exportData.dateStamp}.xlsx`;

    return new NextResponse(excelBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': excelBuffer.length.toString(),
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[Export Route Error] Failed to generate export:', errorMsg);

    return NextResponse.json(
      {
        error: 'Export Generation Failed',
        message: 'An unexpected server error occurred while generating the export report.',
        code: 'GENERATION_ERROR',
      },
      { status: 500 }
    );
  }
}
