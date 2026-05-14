'use client';

import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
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
        <MaintenanceWindowsList />
      </PageContent>
    </PageContainer>
  );
};

export { MaintenancePageClient };
