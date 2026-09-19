'use client';

import { useParams } from 'next/navigation';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { SslWatchlist } from '@/widgets/ssl';

const SslPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Certificates</PageTitle>
      </PageHeader>
      <PageContent className="space-y-4">
        <SslWatchlist workspaceSlug={params.workspaceSlug} />
      </PageContent>
    </PageContainer>
  );
};

export { SslPageClient };
