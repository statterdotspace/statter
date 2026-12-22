import { notFound } from 'next/navigation';
import { BillingPageClient } from './page-client';
import type { Metadata } from 'next';
import { getServerDeploymentMode } from '@/shared/config';

export const metadata: Metadata = {
  title: 'Billing',
};

export default function BillingPage() {
  if (getServerDeploymentMode() !== 'cloud') notFound();

  return <BillingPageClient />;
}
