import { connection } from 'next/server';
import { getPublicCatalogData } from '../lib/data/catalog';
import { getRecentFamilyActivityEvents } from '../lib/activity/familyActivityServer';
import { isWishlistEditingClosed } from '../lib/constants/editing';
import { HomeClient } from '../components/HomeClient';

export const instant = false;

export default async function Home() {
  // Indicate rendering should wait for an incoming user request to fetch fresh catalog data
  await connection();
  const { participants, groups, dataSource, errorMessage } = await getPublicCatalogData();
  const activityResult = await getRecentFamilyActivityEvents(participants, 5).catch(() => ({
    events: [],
    live: false,
    source: 'mock' as const,
  }));
  const editingClosed = isWishlistEditingClosed();

  return (
    <HomeClient
      initialParticipants={participants}
      initialGroups={groups}
      initialActivityEvents={activityResult.events}
      editingClosed={editingClosed}
      dataSource={dataSource}
      errorMessage={errorMessage}
    />
  );
}
