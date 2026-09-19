import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import { Skeleton } from '@statter/ui/components/skeleton';

const IncidentDetailsLoadingState = () => {
  return (
    <PageContainer>
      <PageHeader>
        <Skeleton className="h-8 w-48" />
      </PageHeader>
      <PageContent className="space-y-4">
        <Skeleton className="h-64 rounded-2xl" />
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsLoadingState };
