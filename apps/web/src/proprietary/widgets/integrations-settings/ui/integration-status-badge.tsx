// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Badge } from '@statter/ui/components/badge';
import { integrationStatusLabel } from '@/proprietary/entities/integration';
import type { IntegrationConnectionStatus } from '@/proprietary/entities/integration';
import { cn } from '@/shared/lib/utils';

const STATUS_CLASS: Record<IntegrationConnectionStatus, string> = {
  active: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  needs_reauth: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  suspended: 'text-muted-foreground',
  pending_setup: 'text-muted-foreground',
};

const IntegrationStatusBadge = ({ status }: { status: IntegrationConnectionStatus }) => (
  <Badge variant="outline" className={cn('shrink-0', STATUS_CLASS[status])}>
    {integrationStatusLabel[status]}
  </Badge>
);

export { IntegrationStatusBadge };
