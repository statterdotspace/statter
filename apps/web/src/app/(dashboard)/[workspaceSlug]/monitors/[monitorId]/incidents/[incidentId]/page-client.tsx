'use client';

import { useQuery } from '@tanstack/react-query';
import { incidentApi } from '@/shared/api';
import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import {
  IncidentDetailsLoadingState,
  IncidentDetailsNotFoundState,
  IncidentDetailsPageHeader,
  IncidentDetailsSummaryCard,
} from '@/widgets/incidents';

interface IncidentDetailsPageClientProps {
  workspaceSlug: string;
  monitorId: string;
  incidentId: string;
}

const IncidentDetailsPageClient = ({
  workspaceSlug,
  monitorId,
  incidentId,
}: IncidentDetailsPageClientProps) => {
  const incidentQuery = useQuery({
    queryKey: ['incident', monitorId, incidentId],
    queryFn: () => incidentApi.getById(monitorId, incidentId),
  });

  if (incidentQuery.isLoading) {
    return <IncidentDetailsLoadingState />;
  }

  if (!incidentQuery.data) {
    return <IncidentDetailsNotFoundState workspaceSlug={workspaceSlug} />;
  }

  return (
    <PageContainer>
      <PageHeader>
        <IncidentDetailsPageHeader workspaceSlug={workspaceSlug} />
      </PageHeader>
      <PageContent className="space-y-4">
        <IncidentDetailsSummaryCard incident={incidentQuery.data} workspaceSlug={workspaceSlug} />
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsPageClient };
