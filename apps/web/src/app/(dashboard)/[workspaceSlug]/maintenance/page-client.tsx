'use client';

import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { CreateMaintenanceWindowDialog } from '@/features/maintenance-window';
import { MaintenanceWindowsList } from '@/widgets/maintenance-windows';

const MaintenancePageClient = () => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Maintenance</PageTitle>
        <CreateMaintenanceWindowDialog />
      </PageHeader>
      <PageContent className="space-y-4">
        <PageDescription>
          A planned window keeps checks running but holds back alerts and status-page updates, so a
          deploy never pages anyone.
        </PageDescription>

        <MaintenanceWindowsList />
      </PageContent>
    </PageContainer>
  );
};

export { MaintenancePageClient };
