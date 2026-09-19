import { WorkspaceMemberRole } from '@statter/database';

export type UnifiedMemberRow = {
  id: string;
  /**
   * The account behind the row. Null for pending invitations, which have no
   * user yet — that is also what makes them un-assignable.
   */
  userId: string | null;
  email: string;
  role: WorkspaceMemberRole;
  status: 'active' | 'invited';
  createdAt: Date;
};
