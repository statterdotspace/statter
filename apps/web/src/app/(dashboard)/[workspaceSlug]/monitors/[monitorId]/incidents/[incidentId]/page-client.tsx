'use client';

import { IncidentActionsBar, IncidentTimelineCard } from '@/features/incident';
import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import {
  IncidentDetailsLayout,
  IncidentDetailsLoadingState,
  IncidentDetailsNotFoundState,
  IncidentDetailsPageHeader,
  IncidentDetailsSidebar,
  IncidentDetailsSummaryCard,
  useIncidentDetails,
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
  const { incident, isLoading } = useIncidentDetails(monitorId, incidentId);

  if (isLoading) {
    return <IncidentDetailsLoadingState />;
  }

  if (!incident) {
    return <IncidentDetailsNotFoundState workspaceSlug={workspaceSlug} />;
  }

  return (
    <PageContainer>
      <PageHeader>
        <IncidentDetailsPageHeader workspaceSlug={workspaceSlug} incident={incident} />
      </PageHeader>
      <PageContent className="py-6">
        <IncidentDetailsLayout
          header={<IncidentDetailsSummaryCard incident={incident} />}
          aside={
            <div className="space-y-4">
              <div>
                <IncidentActionsBar incident={incident} />
                <IncidentDetailsSidebar incident={incident} workspaceSlug={workspaceSlug} />
              </div>
              <IncidentExternalIssuesCard incidentId={incident.id} />
            </div>
          }
        >
          <IncidentTimelineCard incident={incident} />
        </IncidentDetailsLayout>
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsPageClient };
