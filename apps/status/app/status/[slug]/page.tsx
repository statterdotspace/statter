import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { StatusPageAccessInfo, StatusPageSnapshot } from '@/lib/status-page';
import { publicStatusPageApi } from '@/lib/api';
import { ProtectedStatusPage, StatusPageView } from '@/components/public-status-page';

interface PublicStatusPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Rendered on every request: a page whose whole purpose is answering "is it
 * down right now?" must never be served from a stale cache.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PublicStatusPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const access = await publicStatusPageApi.getAccess(slug);
    return {
      title: `${access.name} status`,
      description: `Live service status for ${access.name}.`,
      icons: access.logoUrl ? { icon: access.logoUrl } : undefined,
    };
  } catch {
    return { title: 'Status' };
  }
}

export default async function PublicStatusPage({ params }: PublicStatusPageProps) {
  const { slug } = await params;

  let access: StatusPageAccessInfo;

  try {
    access = await publicStatusPageApi.getAccess(slug);
  } catch {
    notFound();
  }

  // Restricted pages are resolved in the browser — see ProtectedStatusPage for
  // why the visitor's own request has to make the call.
  if (access.visibility !== 'public') {
    return <ProtectedStatusPage slug={slug} access={access} />;
  }

  let snapshot: StatusPageSnapshot;

  try {
    snapshot = await publicStatusPageApi.getSnapshot(slug);
  } catch {
    notFound();
  }

  return <StatusPageView snapshot={snapshot} slug={slug} />;
}
