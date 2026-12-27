import { ApiProperty } from '@nestjs/swagger';
import { MonitorRegion } from '@statter/database';
import { MONITOR_REGION_IDS } from '@statter/utils';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class MonitorRegionCapabilitiesResponseDto {
  /** How many regions one monitor may be checked from. 1 = single region only. */
  @Expose()
  maxRegions!: number;

  /** Every region a worker can be deployed to, for the picker. */
  @Expose()
  @ApiProperty({ enum: MONITOR_REGION_IDS, isArray: true })
  availableRegions!: MonitorRegion[];

  /**
   * Confirmations required by the workspace policy for a monitor with this many
   * regions — null when the workspace leaves it to the default.
   */
  @Expose()
  requiredRegionConfirmations!: number | null;
}
