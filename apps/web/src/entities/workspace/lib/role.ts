import type { WorkspaceMembershipRole } from '../model/types';

export const workspaceRoleLabel: Record<WorkspaceMembershipRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
};

export const workspaceRoleClass: Record<WorkspaceMembershipRole, string> = {
  owner: 'border-violet-200 bg-violet-50 text-violet-700',
  admin: 'border-sky-200 bg-sky-50 text-sky-700',
  member: 'border-border bg-muted/60 text-muted-foreground',
};
