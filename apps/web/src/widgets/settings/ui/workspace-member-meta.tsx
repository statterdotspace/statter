'use client';

import { Mail, UserRound } from 'lucide-react';
import type { WorkspaceMemberStatus } from '@/entities';
import { cn } from '@/shared/lib/utils';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';

const STATUS_META: Record<WorkspaceMemberStatus, StatusDotMeta> = {
  active: {
    label: 'Active',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  invited: {
    label: 'Invited',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
};

const WorkspaceMemberStatusIndicator = ({ status }: { status: WorkspaceMemberStatus }) => (
  <StatusDot meta={STATUS_META[status]} />
);

/** An envelope for a pending invitation, a person for an accepted member. */
const WorkspaceMemberIcon = ({
  status,
  className,
}: {
  status: WorkspaceMemberStatus;
  className?: string;
}) => {
  const Icon = status === 'invited' ? Mail : UserRound;
  return <Icon className={cn('shrink-0', className)} aria-hidden />;
};

export { WorkspaceMemberIcon, WorkspaceMemberStatusIndicator };
