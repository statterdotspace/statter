import { Exclude, Expose, Transform } from 'class-transformer';
import { SubscriptionOrm, WorkspacePlan } from '@statter/database';
import { getEffectivePlan } from '../../../billing/helpers/get-effective-plan';

@Exclude()
export class WorkspaceResponseDto {
  @Expose()
  id!: string;

  @Expose()
  name!: string;

  @Expose()
  slug!: string;

  @Expose()
  logoUrl!: string | null;

  /**
   * Effective plan, resolved from the workspace's subscription (its source of
   * truth) rather than stored on the workspace. Requires the `subscription`
   * relation to be loaded — `findById`/`findByUserId` load it.
   */
  @Expose()
  @Transform(({ obj }) =>
    getEffectivePlan((obj as { subscription?: SubscriptionOrm | null }).subscription)
  )
  plan!: WorkspacePlan;

  @Expose()
  inviteCode!: string;

  @Expose()
  membersCount!: number;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
