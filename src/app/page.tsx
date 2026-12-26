import { connection } from 'next/server';
import { getPublicCatalogData } from '../lib/data/catalog';
import { getRecentFamilyActivityEvents } from '../lib/activity/familyActivityServer';
import { getWishlistEditingState } from '../lib/constants/editing';
import { HomeClient } from '../components/HomeClient';

export const instant = false;

export default async function Home() {
  // Indicate rendering should wait for an incoming user request to evaluate live data & schedule
  await connection();
  const { participants, groups, dataSource, errorMessage } = await getPublicCatalogData();
  const activityResult = await getRecentFamilyActivityEvents(participants, 5).catch(() => ({
    events: [],
    live: false,
    source: 'mock' as const,
  }));
  const editingState = getWishlistEditingState();

  return (
    <HomeClient
      initialParticipants={participants}
      initialGroups={groups}
      initialActivityEvents={activityResult.events}
      editingClosed={editingState.isClosed}
      archiveMode={editingState.isArchiveMode}
      christmasEventMode={editingState.isChristmasEventMode}
      dataSource={dataSource}
      errorMessage={errorMessage}
    />
  );
}
