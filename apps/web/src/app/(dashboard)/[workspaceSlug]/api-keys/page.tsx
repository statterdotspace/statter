import { ApiKeysPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'API keys',
};

export default function ApiKeysPage() {
  return <ApiKeysPageClient />;
}
