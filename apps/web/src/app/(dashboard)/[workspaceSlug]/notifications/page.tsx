import { NotificationsPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Notifications',
};

export default function NotificationsPage() {
  return <NotificationsPageClient />;
}
