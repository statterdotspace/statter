'use client';

import { useParams } from 'next/navigation';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { SslWatchlist } from '@/widgets/ssl';

const SslPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Certificates</PageTitle>
      </PageHeader>
      <PageContent className="space-y-4">
        <PageDescription>
          Expiry dates for the TLS certificates behind your monitored hosts, warned about early
          enough to renew them calmly.
        </PageDescription>

        <SslWatchlist workspaceSlug={params.workspaceSlug} />
      </PageContent>
    </PageContainer>
  );
};

export { SslPageClient };
