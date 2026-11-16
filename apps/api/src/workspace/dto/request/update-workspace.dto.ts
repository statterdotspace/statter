import { IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { WorkspaceAlertingSettingsDto } from './workspace-alerting-settings.dto';

export class UpdateWorkspaceDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  logoUrl?: string;

  /** Workspace-wide alerting policy — currently the confirmation rule. */
  @IsOptional()
  @ValidateNested()
  @Type(() => WorkspaceAlertingSettingsDto)
  alertingSettings?: WorkspaceAlertingSettingsDto;
}
