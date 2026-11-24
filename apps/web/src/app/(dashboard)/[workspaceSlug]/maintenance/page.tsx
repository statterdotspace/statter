import { MaintenancePageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Maintenance',
};

export default function MaintenancePage() {
  return <MaintenancePageClient />;
}
