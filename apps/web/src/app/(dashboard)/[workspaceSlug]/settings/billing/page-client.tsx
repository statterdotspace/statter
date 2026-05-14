'use client';

import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { BillingSummaryCard } from '@/widgets/billing';

const SettingsBillingPageClient = () => {
  return (
    <PageContainer>
      <PageContent>
        <div className="mb-6">
          <h3 className="font-semibold">Billing</h3>
          <p className="mt-1 text-sm text-neutral-500">
            Manage your workspace subscription and payment details.
          </p>
        </div>

        <div className="max-w-xl">
          <BillingSummaryCard />
        </div>
      </PageContent>
    </PageContainer>
  );
};

export { SettingsBillingPageClient };
