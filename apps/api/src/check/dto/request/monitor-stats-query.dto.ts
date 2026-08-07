import { IsDateString, IsIn, IsOptional } from 'class-validator';

export type StatsPeriod = '24h' | '7d' | '30d';

export class MonitorStatsQueryDto {
  // Legacy fixed period — fallback when no explicit range is supplied.
  @IsOptional()
  @IsIn(['24h', '7d', '30d'])
  period?: StatsPeriod;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
