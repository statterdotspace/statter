'use client';

import { AlertingPage } from '@/widgets/alerting';
import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';

const AlertingPageClient = () => (
  <PageContainer className="overflow-hidden">
    <PageHeader>
      <PageTitle>Alerting</PageTitle>
    </PageHeader>

    <div className="shrink-0 border-b border-border px-6 py-2.5">
      <PageDescription className="mx-auto max-w-5xl text-xs text-muted-foreground">
        Decide who hears about an incident, who gets called if nobody answers, and{' '}
        <DocLink href={DOCS.ALERTING}>whose turn it is</DocLink> to carry the pager.
      </PageDescription>
    </div>

    <AlertingPage />
  </PageContainer>
);

export { AlertingPageClient };
