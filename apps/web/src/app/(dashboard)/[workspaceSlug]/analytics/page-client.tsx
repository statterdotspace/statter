'use client';

import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { AnalyticsView } from '@/widgets/analytics';

const AnalyticsPageClient = () => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Analytics</PageTitle>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          Latency, availability and <DocLink href={DOCS.ANALYTICS}>SLO burn</DocLink> read together,
          so a slow week is visible long before it turns into an outage.
        </PageDescription>

        <AnalyticsView />
      </PageContent>
    </PageContainer>
  );
};

export { AnalyticsPageClient };
