import { ApiProperty } from '@nestjs/swagger';
import { CheckStatus, MonitorRegion } from '@statter/database';
import { MONITOR_REGION_IDS } from '@statter/utils';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class MonitorRegionStateResponseDto {
  @Expose()
  @ApiProperty({ enum: MONITOR_REGION_IDS })
  region!: MonitorRegion;

  @Expose()
  lastStatus!: CheckStatus | null;

  @Expose()
  lastCheckedAt!: Date | null;

  @Expose()
  lastLatencyMs!: number | null;

  @Expose()
  consecutiveFailures!: number;

  @Expose()
  consecutiveSuccesses!: number;

  /** True when this region's own failure threshold was met — it votes "down". */
  @Expose()
  isDown!: boolean;

  @Expose()
  firstFailureAt!: Date | null;
}
