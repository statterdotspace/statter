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
      <PageContent className="flex flex-col gap-5">
        <PageDescription className="text-xs text-muted-foreground">
          Expiry dates for the TLS certificates behind your monitored hosts, warned about early
          enough to renew them calmly.
        </PageDescription>

        <div>
          <SslWatchlist workspaceSlug={params.workspaceSlug} />
        </div>
      </PageContent>
    </PageContainer>
  );
};

export { SslPageClient };
