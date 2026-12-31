'use client';

import type { StatusPageDomainStatus } from '@/entities/status-page';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { STATUS_COPY } from './constants';

const STATUS_TONE: Record<StatusPageDomainStatus, Omit<StatusDotMeta, 'label'>> = {
  none: { dotClass: 'bg-muted-foreground/40', textClass: 'text-muted-foreground' },
  pending: { dotClass: 'bg-amber-500', textClass: 'text-amber-700 dark:text-amber-400' },
  verifying: { dotClass: 'bg-amber-500', textClass: 'text-amber-700 dark:text-amber-400' },
  active: { dotClass: 'bg-emerald-500', textClass: 'text-emerald-700 dark:text-emerald-400' },
  failed: { dotClass: 'bg-destructive', textClass: 'text-destructive' },
};

/** Domain verification state as a dot + word; DNS checks still running pulse. */
const StatusBadge = ({ status }: { status: StatusPageDomainStatus }) => (
  <StatusDot
    meta={{ label: STATUS_COPY[status].label, ...STATUS_TONE[status] }}
    pulse={status === 'pending' || status === 'verifying'}
  />
);

export { StatusBadge };
