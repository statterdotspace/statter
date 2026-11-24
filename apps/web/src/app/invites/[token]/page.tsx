import { InviteTokenPageClient } from './page-client';
import type { Metadata } from 'next';
import { NO_INDEX_PAGE } from '@/shared/config';

export const metadata: Metadata = {
  title: 'Workspace invite',
  ...NO_INDEX_PAGE,
};

interface InviteTokenPageProps {
  params: Promise<{ token: string }>;
}

export default async function InviteTokenPage({ params }: InviteTokenPageProps) {
  const { token } = await params;
  return <InviteTokenPageClient token={token} />;
}
