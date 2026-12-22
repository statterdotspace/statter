'use client';

import { useQuery } from '@tanstack/react-query';
import { IncidentActionsBar, IncidentTimelineCard } from '@/features/incident';
import { incidentApi, workspaceApi } from '@/shared/api';
import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import {
  IncidentDetailsLoadingState,
  IncidentDetailsNotFoundState,
  IncidentDetailsPageHeader,
  IncidentDetailsSidebar,
  IncidentDetailsSummaryCard,
} from '@/widgets/incidents';
import { IncidentExternalIssuesCard } from '@/proprietary/widgets/incident-external-issues';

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

  const membersQuery = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
  });

  if (incidentQuery.isLoading) {
    return <IncidentDetailsLoadingState />;
  }

  if (!incidentQuery.data) {
    return <IncidentDetailsNotFoundState workspaceSlug={workspaceSlug} />;
  }

  const incident = incidentQuery.data;
  const assigneeEmail =
    membersQuery.data?.data.find((member) => member.userId === incident.assigneeId)?.email ?? null;

  return (
    <PageContainer>
      <PageHeader>
        <IncidentDetailsPageHeader
          workspaceSlug={workspaceSlug}
          incidentId={incident.id}
          monitorId={incident.monitorId}
        />
      </PageHeader>
      <PageContent className="space-y-5">
        <IncidentDetailsSummaryCard
          incident={incident}
          workspaceSlug={workspaceSlug}
          assigneeEmail={assigneeEmail}
        />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="order-2 min-w-0 lg:order-1">
            <IncidentTimelineCard incident={incident} />
          </section>
          <aside className="order-1 min-w-0 space-y-5 lg:order-2 lg:sticky lg:top-4">
            <IncidentActionsBar incident={incident} />
            <IncidentExternalIssuesCard incidentId={incident.id} />
            <IncidentDetailsSidebar incident={incident} workspaceSlug={workspaceSlug} />
          </aside>
        </div>
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsPageClient };
