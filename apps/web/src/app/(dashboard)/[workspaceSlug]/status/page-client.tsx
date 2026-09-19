'use client';

import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { StatusPagesList } from '@/widgets/status-pages';

interface StatusPageClientProps {
  workspaceSlug: string;
}

const StatusPageClient = ({ workspaceSlug }: StatusPageClientProps) => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Status pages</PageTitle>
      </PageHeader>
      <PageContent>
        <StatusPagesList workspaceSlug={workspaceSlug} />
      </PageContent>
    </PageContainer>
  );
};

export { StatusPageClient };
