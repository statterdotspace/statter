import { notFound } from 'next/navigation';
import { BillingPageClient } from './page-client';
import type { Metadata } from 'next';
import { instanceApi } from '@/shared/api';

export const metadata: Metadata = {
  title: 'Billing',
};

export default async function BillingPage() {
  const config = await instanceApi.getConfigOnServer();
  if (config.deploymentMode !== 'cloud') notFound();

  return <BillingPageClient />;
}
