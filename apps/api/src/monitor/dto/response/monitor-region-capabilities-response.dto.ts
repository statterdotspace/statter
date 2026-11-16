import { MonitorRegion } from '@statter/database';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class MonitorRegionCapabilitiesResponseDto {
  /** How many regions one monitor may be checked from. 1 = single region only. */
  @Expose()
  maxRegions!: number;

  /** Every region a worker can be deployed to, for the picker. */
  @Expose()
  availableRegions!: MonitorRegion[];

  /**
   * Confirmations required by the workspace policy for a monitor with this many
   * regions — null when the workspace leaves it to the default.
   */
  @Expose()
  requiredRegionConfirmations!: number | null;
}
