import { MonitorsPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Monitors',
};

export default function MonitorsPage() {
  return <MonitorsPageClient />;
}
