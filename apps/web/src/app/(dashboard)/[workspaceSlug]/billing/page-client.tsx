'use client';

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
        <section className="mb-6">
          <PageDescription className="mb-4">
            Your plan, the quotas that come with it, and the card every invoice is charged to.
          </PageDescription>

          <BillingSummaryCard />
        </section>

        <section>
          <div className="mb-4">
            <h3 className="font-heading text-base font-semibold">Compare plans</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              See every feature side by side. You can upgrade or downgrade at any time.
            </p>
          </div>

          <PlanComparison />
        </section>
      </PageContent>
    </PageContainer>
  );
};

export { BillingPageClient };
