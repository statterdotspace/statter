import type { WorkspaceMembershipRole } from '../model/types';

/**
 * Mirrors the API's `WorkspaceWriteGuard`: only owners and admins change a
 * workspace; members read. The server stays the authority — this only greys
 * out what it would refuse.
 */
export const canWriteWorkspace = (role: WorkspaceMembershipRole | null | undefined): boolean =>
  role === 'owner' || role === 'admin';

export const WRITE_RESTRICTED_HINT = 'Only editors can do this';
