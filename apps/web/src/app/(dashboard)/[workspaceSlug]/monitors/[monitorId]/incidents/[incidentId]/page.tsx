import { IncidentDetailsPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Incident details',
};

interface IncidentDetailsPageProps {
  params: Promise<{ workspaceSlug: string; monitorId: string; incidentId: string }>;
}

export default async function IncidentDetailsPage({ params }: IncidentDetailsPageProps) {
  const { workspaceSlug, monitorId, incidentId } = await params;
  return (
    <IncidentDetailsPageClient
      workspaceSlug={workspaceSlug}
      monitorId={monitorId}
      incidentId={incidentId}
    />
  );
}
