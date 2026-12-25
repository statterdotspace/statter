// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useParams } from 'next/navigation';
import { ScrollText } from 'lucide-react';
import { buttonVariants } from '@statter/ui/components/button';
import { UpgradeLink, useDeploymentMode } from '@/entities/instance';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const AuditLogLockedState = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const { isCloud } = useDeploymentMode();

  return (
    <Empty className="md:mt-20">
      <EmptyHeader>
        <EmptyMedia>
          <EmptyIllustration icon={ScrollText} />
        </EmptyMedia>
        <EmptyTitle>Audit log is an Enterprise feature</EmptyTitle>
        <EmptyDescription>
          {isCloud ? 'Upgrade to Enterprise' : 'Activate an Enterprise license'} to see who changed
          what in this workspace — logins, membership, monitors, API keys and more — with a full
          year of history and CSV/JSON export.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <UpgradeLink
          workspaceSlug={params.workspaceSlug}
          className={buttonVariants({ size: 'lg' })}
        >
          {isCloud ? 'View plans' : 'Enter license'}
        </UpgradeLink>
      </EmptyContent>
    </Empty>
  );
};

export { AuditLogLockedState };
