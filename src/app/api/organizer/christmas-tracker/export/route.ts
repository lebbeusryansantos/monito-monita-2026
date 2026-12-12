import { NextRequest, NextResponse } from 'next/server';
import {
  getOrganizerAuthSession,
  renewOrganizerSessionIfNeeded,
} from '../../../../../lib/auth/organizer';
import { buildChristmasTrackerCsv } from '../../../../../lib/tracking/christmasTracker';
import {
  generateChristmasTrackerExcel,
  loadChristmasTrackingSnapshot,
} from '../../../../../lib/tracking/christmasTrackerServer';

/**
 * GET /api/organizer/christmas-tracker/export?format=xlsx|csv
 * Strictly protected organizer-only export route for Christmas Day Gift Tracker backup.
 */
export async function GET(request: NextRequest) {
  // 1. Enforce Server-Side Organizer Authorization
  const auth = await getOrganizerAuthSession();
  if (!auth.isAuthorized) {
    return NextResponse.json(
      {
        error: 'Unauthorized',
        message: 'An active organizer session is required to export Christmas Day gift tracking data.',
        code: 'UNAUTHORIZED',
      },
      {
        status: 401,
        headers: { 'Cache-Control': 'private, no-cache, no-store, must-revalidate' },
      }
    );
  }

  await renewOrganizerSessionIfNeeded(auth.payload);

  // 2. Validate requested export format
  const rawFormat = (request.nextUrl.searchParams.get('format') || 'xlsx').toLowerCase().trim();
  const format = rawFormat === 'excel' ? 'xlsx' : rawFormat;

  if (format !== 'xlsx' && format !== 'csv') {
    return NextResponse.json(
      {
        error: 'Bad Request',
        message: 'Invalid export format. Supported formats are "xlsx" and "csv".',
        code: 'INVALID_FORMAT',
      },
      { status: 400 }
    );
  }

  try {
    const snapshot = await loadChristmasTrackingSnapshot();
    if (!snapshot.success) {
      return NextResponse.json(
        {
          error: 'Export Unavailable',
          message: snapshot.message,
          code: snapshot.code,
        },
        { status: snapshot.code === 'UNCONFIGURED' ? 503 : 500 }
      );
    }

    if (format === 'csv') {
      const rosterById = new Map(snapshot.roster.map((r) => [r.id, r]));
      const csvContent = buildChristmasTrackerCsv(snapshot.records, rosterById);
      const csvBuffer = Buffer.from(csvContent, 'utf8');
      const filename = `Monito_Monita_2026_Christmas_Day_Tracker_${snapshot.dateStamp}.csv`;

      return new NextResponse(csvBuffer as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': csvBuffer.length.toString(),
          'Cache-Control': 'private, no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      });
    }

    const excelBuffer = await generateChristmasTrackerExcel(
      snapshot.records,
      snapshot.roster,
      snapshot.generatedAtFormatted
    );
    const filename = `Monito_Monita_2026_Christmas_Day_Tracker_${snapshot.dateStamp}.xlsx`;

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
    console.error('[Christmas Tracker Export Error]:', errorMsg);

    return NextResponse.json(
      {
        error: 'Export Generation Failed',
        message: 'An unexpected server error occurred while exporting the Christmas Day tracker.',
        code: 'GENERATION_ERROR',
      },
      { status: 500 }
    );
  }
}
