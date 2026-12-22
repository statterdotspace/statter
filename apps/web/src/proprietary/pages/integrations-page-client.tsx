// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useParams } from 'next/navigation';
import { Badge } from '@statter/ui/components/badge';
import { useIntegrationCapabilities } from '@/proprietary/entities/integration';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { IntegrationsSettings } from '@/proprietary/widgets/integrations-settings';

const IntegrationsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const capabilities = useIntegrationCapabilities().data;

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Integrations</PageTitle>
        {capabilities && capabilities.maxConnections > 0 ? (
          <Badge variant="outline" className="tabular-nums">
            {capabilities.used} of {capabilities.maxConnections} connections
          </Badge>
        ) : null}
      </PageHeader>
      <PageContent className="flex flex-col gap-6">
        <PageDescription>
          File incidents into your issue tracker and keep each issue in sync.
        </PageDescription>
        <IntegrationsSettings workspaceSlug={params.workspaceSlug} />
      </PageContent>
    </PageContainer>
  );
};

export { IntegrationsPageClient };
