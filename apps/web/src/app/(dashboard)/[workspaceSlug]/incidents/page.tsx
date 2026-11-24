import { IncidentsPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Incidents',
};

export default function IncidentsPage() {
  return <IncidentsPageClient />;
}
