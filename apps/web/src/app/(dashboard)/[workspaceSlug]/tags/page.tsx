import { TagsPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tags',
};

export default function TagsPage() {
  return <TagsPageClient />;
}
