import { SubscriptionActionClient } from '../subscription-action-client';

interface ConfirmPageProps {
  searchParams: Promise<{ token?: string }>;
}

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Confirm subscription' };

export default async function ConfirmSubscriptionPage({ searchParams }: ConfirmPageProps) {
  const { token } = await searchParams;

  return <SubscriptionActionClient action="confirm" token={token ?? null} />;
}
