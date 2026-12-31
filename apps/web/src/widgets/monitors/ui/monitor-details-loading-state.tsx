import { DetailsLayout } from '@/shared/ui/details-layout';
import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import { Skeleton } from '@statter/ui/components/skeleton';

/** Mirrors the monitor page: breadcrumb, title line, metric strip, charts and property rows. */
const MonitorDetailsLoadingState = () => {
  return (
    <PageContainer>
      <PageHeader>
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-32" />
        </div>
      </PageHeader>
      <PageContent className="py-6">
        <DetailsLayout
          header={
            <div className="space-y-2.5">
              <Skeleton className="h-7 w-1/2" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          }
          aside={
            <div className="space-y-1">
              <Skeleton className="mx-2 mb-2 h-3 w-20" />
              {Array.from({ length: 12 }, (_, index) => (
                <div key={index} className="flex h-8 items-center gap-2 px-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 flex-1" />
                </div>
              ))}
            </div>
          }
        >
          <div className="space-y-6">
            <Skeleton className="h-36 rounded-lg" />
            <Skeleton className="h-6 w-full" />
            <div className="space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-64 rounded-lg" />
            </div>
          </div>
        </DetailsLayout>
      </PageContent>
    </PageContainer>
  );
};

export { MonitorDetailsLoadingState };
