import { Exclude, Expose } from 'class-transformer';
import { WorkspaceMemberRole } from '@statter/database';

export type WorkspaceMemberStatus = 'active' | 'invited';

@Exclude()
export class WorkspaceMemberRowDto {
  @Expose()
  id!: string;

  /** Null for pending invitations — they cannot own an incident yet. */
  @Expose()
  userId!: string | null;

  @Expose()
  email!: string;

  @Expose()
  role!: WorkspaceMemberRole;

  @Expose()
  status!: WorkspaceMemberStatus;
}

