import React from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getOrganizerAuthSession } from '../../../lib/auth/organizer';
import { loadChristmasTrackingSnapshot } from '../../../lib/tracking/christmasTrackerServer';
import { ChristmasGiftTrackerClient } from '../../../components/ChristmasGiftTrackerClient';

export const instant = false;

export const metadata: Metadata = {
  title: 'Christmas Day Gift Tracker | Monito Monita 2026 Organizer',
  description: 'Private organizer-only Christmas Day gift assignment, fulfillment, and outcome tracking dashboard.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ChristmasTrackerPage() {
  // Always evaluate fresh per-request session cookies and tracking records
  await connection();

  const auth = await getOrganizerAuthSession();

  // Strict server-side isolation: never fetch or pass organizer tracking data to unauthenticated clients
  if (!auth.isAuthorized) {
    return (
      <ChristmasGiftTrackerClient
        initialAuthenticated={false}
        initialRecords={[]}
        initialRoster={[]}
        initialMigrationPending={false}
        initialLoadError={null}
      />
    );
  }

  const snapshot = await loadChristmasTrackingSnapshot();
  if (!snapshot.success) {
    return (
      <ChristmasGiftTrackerClient
        initialAuthenticated={true}
        initialRecords={[]}
        initialRoster={[]}
        initialMigrationPending={false}
        initialLoadError={snapshot.message}
      />
    );
  }

  return (
    <ChristmasGiftTrackerClient
      initialAuthenticated={true}
      initialRecords={snapshot.records}
      initialRoster={snapshot.roster}
      initialMigrationPending={snapshot.migrationPending}
      initialLoadError={null}
    />
  );
}
