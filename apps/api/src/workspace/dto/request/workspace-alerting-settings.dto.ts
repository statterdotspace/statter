import { IsInt, Max, Min, ValidateIf } from 'class-validator';
import { MAX_REGION_CONFIRMATIONS } from '@statter/utils';

/** Workspace-wide alerting policy. */
export class WorkspaceAlertingSettingsDto {
  /**
   * How many regions must independently confirm a monitor is down before an
   * incident opens. `null` leaves it to the per-monitor default (one region →
   * one confirmation, two or more → two) and is always clamped to how many
   * regions the monitor actually has.
   */
  @ValidateIf((o: WorkspaceAlertingSettingsDto) => o.requiredRegionConfirmations !== null)
  @IsInt()
  @Min(1)
  @Max(MAX_REGION_CONFIRMATIONS)
  requiredRegionConfirmations!: number | null;
}
