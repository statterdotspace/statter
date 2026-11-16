import { Exclude, Expose, Transform } from 'class-transformer';
import { SubscriptionOrm, WorkspaceAlertingSettings, WorkspacePlan } from '@statter/database';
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

  /**
   * Workspace-wide alerting policy. Null means every rule is left at its
   * default — the dashboard explains what that default resolves to.
   */
  @Expose()
  alertingSettings!: WorkspaceAlertingSettings | null;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
