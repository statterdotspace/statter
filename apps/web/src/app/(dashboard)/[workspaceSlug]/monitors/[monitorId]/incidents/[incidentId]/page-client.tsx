'use client';

import { useQuery } from '@tanstack/react-query';
import { IncidentActionsBar, IncidentTimelineCard } from '@/features/incident';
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
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="order-2 min-w-0 lg:order-1"><IncidentTimelineCard incident={incidentQuery.data} /></div>
          <aside className="order-1 min-w-0 lg:order-2 lg:sticky lg:top-4"><IncidentActionsBar incident={incidentQuery.data} /></aside>
        </div>
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsPageClient };
