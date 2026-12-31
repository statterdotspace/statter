import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import { Skeleton } from '@statter/ui/components/skeleton';
import { IncidentDetailsLayout } from './incident-details-layout';

/** Mirrors the issue view: breadcrumb, title block, activity rail and property rows. */
const IncidentDetailsLoadingState = () => {
  return (
    <PageContainer>
      <PageHeader>
        <div className="flex flex-1 items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="size-7" />
          </div>
        </div>
      </PageHeader>
      <PageContent className="py-6">
        <IncidentDetailsLayout
          header={
            <div className="space-y-4">
              <div className="space-y-2.5">
                <Skeleton className="h-7 w-2/3" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            </div>
          }
          aside={
            <div className="space-y-3">
              <div className="flex gap-2 px-2">
                <Skeleton className="h-7 flex-1" />
                <Skeleton className="h-7 flex-1" />
              </div>
              <div className="space-y-1">
                {Array.from({ length: 10 }, (_, index) => (
                  <div key={index} className="flex h-8 items-center gap-2 px-2">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3.5 flex-1" />
                  </div>
                ))}
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            <Skeleton className="h-5 w-full" />
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="size-6 rounded-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        </IncidentDetailsLayout>
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsLoadingState };
