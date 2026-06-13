import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import { IncidentDetailsPageHeader } from './incident-details-page-header';

interface IncidentDetailsNotFoundStateProps {
  workspaceSlug: string;
}

const IncidentDetailsNotFoundState = ({ workspaceSlug }: IncidentDetailsNotFoundStateProps) => {
  return (
    <PageContainer>
      <PageHeader>
        <IncidentDetailsPageHeader workspaceSlug={workspaceSlug} />
      </PageHeader>
      <PageContent>
        <div className="text-sm text-neutral-500">Incident not found.</div>
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsNotFoundState };
