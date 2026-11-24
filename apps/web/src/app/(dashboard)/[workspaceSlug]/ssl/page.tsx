import { SslPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Certificates',
};

export default function SslPage() {
  return <SslPageClient />;
}
