import { StatusPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status pages',
};

interface StatusPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function StatusPage({ params }: StatusPageProps) {
  const { workspaceSlug } = await params;

  return <StatusPageClient workspaceSlug={workspaceSlug} />;
}
