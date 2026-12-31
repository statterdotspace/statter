import { Badge } from '@statter/ui/components/badge';
import { cn } from '@/shared/lib/utils';
import { workspaceRoleClass, workspaceRoleLabel } from '../lib/role';
import type { WorkspaceMembershipRole } from '../model/types';

/** A member's workspace role as a coloured chip; same shape as the other list chips. */
const WorkspaceRoleBadge = ({
  role,
  className,
}: {
  role: WorkspaceMembershipRole;
  className?: string;
}) => (
  <Badge
    variant="outline"
    className={cn(
      'rounded-md px-1.5 text-[11px] leading-none',
      workspaceRoleClass[role],
      className
    )}
  >
    {workspaceRoleLabel[role]}
  </Badge>
);

export { WorkspaceRoleBadge };
