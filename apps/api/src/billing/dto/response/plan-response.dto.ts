import { Exclude, Expose, Type } from 'class-transformer';
import { WorkspacePlan } from '@statter/database';
import { PlanLimits } from '../../billing-plans';

@Exclude()
class PlanLimitsDto implements PlanLimits {
  @Expose()
  maxMembers!: number;

  @Expose()
  maxProjects!: number;

  @Expose()
  maxMonitors!: number;

  @Expose()
  minIntervalSeconds!: number;
}

@Exclude()
export class PlanResponseDto {
  @Expose()
  plan!: WorkspacePlan;

  @Expose()
  name!: string;

  @Expose()
  priceMonthly!: number;

  @Expose()
  currency!: string;

  @Expose()
  paddlePriceId!: string | null;

  @Expose()
  features!: string[];

  @Expose()
  @Type(() => PlanLimitsDto)
  limits!: PlanLimitsDto;
}
