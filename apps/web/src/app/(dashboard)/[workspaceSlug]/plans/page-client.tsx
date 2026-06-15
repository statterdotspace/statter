'use client';

import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { PlansGrid } from '@/widgets/billing';

const PlansPageClient = () => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Plans</PageTitle>
      </PageHeader>
      <PageContent>
        <p className="mb-6 text-sm text-neutral-500">
          Choose the plan that fits your workspace. You can upgrade or downgrade at any time.
        </p>

        <PlansGrid />
      </PageContent>
    </PageContainer>
  );
};

export { PlansPageClient };
