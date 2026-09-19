import { StatusPageClient } from './page-client';

interface StatusPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function StatusPage({ params }: StatusPageProps) {
  const { workspaceSlug } = await params;

  return <StatusPageClient workspaceSlug={workspaceSlug} />;
}
