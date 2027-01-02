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
  alertingSettings!: WorkspaceAlertingSettings | null;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
