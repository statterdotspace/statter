import { Exclude, Expose, Type } from 'class-transformer';
import { MonitorRegionStateResponseDto } from './monitor-region-state-response.dto';

@Exclude()
export class MonitorRegionsResponseDto {
  /** One entry per region the monitor is watched from, reporting or not. */
  @Expose()
  @Type(() => MonitorRegionStateResponseDto)
  states!: MonitorRegionStateResponseDto[];

  /** How many regions must agree before an incident opens. */
  @Expose()
  requiredConfirmations!: number;

  /** How many are currently voting "down". */
  @Expose()
  downCount!: number;
}
