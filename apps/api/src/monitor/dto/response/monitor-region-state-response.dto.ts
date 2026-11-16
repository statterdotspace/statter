import { CheckStatus, MonitorRegion } from '@statter/database';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class MonitorRegionStateResponseDto {
  @Expose()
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
