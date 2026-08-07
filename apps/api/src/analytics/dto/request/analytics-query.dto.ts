import { IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ANALYTICS_PERIOD, AnalyticsPeriod } from '@/analytics/constants/analytics-period.constant';

export class AnalyticsQueryDto {
  // Legacy fixed period — kept as a fallback when no explicit range is given.
  @IsOptional()
  @IsIn(Object.values(ANALYTICS_PERIOD))
  period?: AnalyticsPeriod = ANALYTICS_PERIOD.THIRTY_DAYS;

  // Explicit range (ISO). The client resolves any preset — including "to date"
  // and "All Time" — into from/to, so the backend only deals with a range.
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsUUID('4')
  projectId?: string;

  @IsOptional()
  @IsUUID('4')
  monitorId?: string;

  @IsOptional()
  @IsString()
  domain?: string;
}

export class SloQueryDto extends AnalyticsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number = 50;
}
