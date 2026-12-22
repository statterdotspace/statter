import { IntegrationsPageClient } from '@/proprietary/pages/integrations-page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Integrations',
};

export default function IntegrationsPage() {
  return <IntegrationsPageClient />;
}
