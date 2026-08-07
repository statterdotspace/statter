'use client';

import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { AnalyticsView } from '@/widgets/analytics';

const AnalyticsPageClient = () => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Analytics</PageTitle>
      </PageHeader>
      <PageContent>
        <AnalyticsView />
      </PageContent>
    </PageContainer>
  );
};

export { AnalyticsPageClient };
