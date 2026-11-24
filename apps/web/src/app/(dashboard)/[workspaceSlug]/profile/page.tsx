import { ProfilePageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Profile',
};

export default function ProfilePage() {
  return <ProfilePageClient />;
}
