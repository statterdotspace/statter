import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  SubscriptionOrm,
  WorkspaceAlertingSettings,
  WorkspaceOrm,
  WorkspacePlan,
} from '@statter/database';
import { isSelfHosted } from '@statter/utils';
import { PlanLimits } from '../../../billing/types';
import { getWorkspaceLimits } from '../../helpers/workspace-entitlement';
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
  plan!: WorkspacePlan | 'community';

  @Expose()
  @Transform(({ obj }) => (isSelfHosted() ? getWorkspaceLimits(obj as WorkspaceOrm) : undefined))
  @ApiPropertyOptional({
    description:
      'Effective limits of this workspace. Self-hosted only; cloud clients use the plan.',
  })
  limits?: PlanLimits;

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
