import { IsInt, Max, Min, ValidateIf } from 'class-validator';
import { MAX_REGION_CONFIRMATIONS } from '@statter/utils';

export class WorkspaceAlertingSettingsDto {
  @ValidateIf((o: WorkspaceAlertingSettingsDto) => o.requiredRegionConfirmations !== null)
  @IsInt()
  @Min(1)
  @Max(MAX_REGION_CONFIRMATIONS)
  requiredRegionConfirmations!: number | null;
}
