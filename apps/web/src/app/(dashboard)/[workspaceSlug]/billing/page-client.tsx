'use client';

import { DetailsSection } from '@/shared/ui/details-layout';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { BillingSummaryCard, PlanComparison } from '@/widgets/billing';

const BillingPageClient = () => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Billing</PageTitle>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          Your plan, the quotas that come with it, and the card every invoice is charged to.
        </PageDescription>

        <div className="space-y-8 pb-4">
          <DetailsSection title="Current plan">
            <BillingSummaryCard />
          </DetailsSection>

          <DetailsSection
            title="Compare plans"
            description="See every feature side by side. You can upgrade or downgrade at any time."
          >
            <PlanComparison />
          </DetailsSection>
        </div>
      </PageContent>
    </PageContainer>
  );
};

export { BillingPageClient };
