import { AlertingPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Alerting',
};

export default function AlertingPage() {
  return <AlertingPageClient />;
}
