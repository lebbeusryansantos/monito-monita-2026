import { connection } from 'next/server';
import { getPublicCatalogData } from '../lib/data/catalog';
import { HomeClient } from '../components/HomeClient';

export const instant = false;

export default async function Home() {
  // Indicate rendering should wait for an incoming user request to fetch fresh catalog data
  await connection();
  const { participants, groups, dataSource, errorMessage } = await getPublicCatalogData();

  return (
    <HomeClient
      initialParticipants={participants}
      initialGroups={groups}
      dataSource={dataSource}
      errorMessage={errorMessage}
    />
  );
}
