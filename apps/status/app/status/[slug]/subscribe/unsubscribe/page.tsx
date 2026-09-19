import { SubscriptionActionClient } from '../subscription-action-client';

interface UnsubscribePageProps {
  searchParams: Promise<{ token?: string }>;
}

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Unsubscribe' };

export default async function UnsubscribePage({ searchParams }: UnsubscribePageProps) {
  const { token } = await searchParams;

  return <SubscriptionActionClient action="unsubscribe" token={token ?? null} />;
}
