import { ApiProperty } from '@nestjs/swagger';
import { CheckStatus, MonitorRegion } from '@statter/database';
import { MONITOR_REGION_IDS } from '@statter/utils';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
export class IncidentMonitorDto {
  @Expose()
  id!: string;

  @Expose()
  name!: string;

  @Expose()
  url!: string;
}

@Exclude()
export class IncidentResponseDto {
  @Expose()
  id!: string;

  @Expose()
  monitorId!: string;

  @Expose()
  checkedAt!: Date;

  @Expose()
  status!: CheckStatus;

  @Expose()
  statusCode!: number | null;

  @Expose()
  latencyMs!: number | null;

  @Expose()
  @ApiProperty({ enum: MONITOR_REGION_IDS })
  region!: MonitorRegion;

  @Expose()
  responseSizeBytes!: number | null;

  @Expose()
  errorMessage!: string | null;

  @Expose()
  @Type(() => IncidentMonitorDto)
  monitor!: IncidentMonitorDto;
}
