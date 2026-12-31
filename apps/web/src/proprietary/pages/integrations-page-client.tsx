// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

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
  const capabilities = useIntegrationCapabilities().data;

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Integrations</PageTitle>
        {capabilities && capabilities.maxConnections > 0 ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {capabilities.used} of {capabilities.maxConnections} connections
          </p>
        ) : null}
      </PageHeader>
      <PageContent className="flex flex-col gap-6">
        <PageDescription>
          File incidents into GitHub or GitLab as issues, and keep each issue in sync with its
          incident.
        </PageDescription>
        <IntegrationsSettings />
      </PageContent>
    </PageContainer>
  );
};

export { IntegrationsPageClient };
