import type { WorkspaceMembershipRole } from '../model/types';

/**
 * Mirrors the API's `WorkspaceWriteGuard`: only owners and admins change a
 * workspace; members read. The server stays the authority — this only greys
 * out what it would refuse.
 */
export const canWriteWorkspace = (role: WorkspaceMembershipRole | null | undefined): boolean =>
  role === 'owner' || role === 'admin';

export const WRITE_RESTRICTED_HINT = 'Only editors can do this';

/**
 * Mirrors the API's member/invitation removal rule: owners manage everyone,
 * admins manage plain members only, members manage nobody.
 */
export const canManageMember = (
  currentRole: WorkspaceMembershipRole | null | undefined,
  targetRole: WorkspaceMembershipRole
): boolean => currentRole === 'owner' || (currentRole === 'admin' && targetRole === 'member');
