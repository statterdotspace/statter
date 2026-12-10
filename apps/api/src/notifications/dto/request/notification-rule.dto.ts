import { IncidentSeverity, IncidentTrigger, MonitorEnvironment } from '@statter/database';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_INTEGRATION_TARGETS_PER_RULE } from '../../constants/notification-rule.constants';

/** Every list is a whitelist; omitting one means "don't care". */
export class NotificationRuleConditionsDto {
  @IsOptional()
  @IsArray()
  @IsEnum(IncidentSeverity, { each: true })
  severities?: IncidentSeverity[];

  @IsOptional()
  @IsArray()
  @IsEnum(MonitorEnvironment, { each: true })
  environments?: MonitorEnvironment[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  tags?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  monitorIds?: string[];

  @IsOptional()
  @IsArray()
  @IsEnum(IncidentTrigger, { each: true })
  triggers?: IncidentTrigger[];
}

export class CreateNotificationRuleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  /** Lower runs first; the catch-all belongs at the bottom. */
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationRuleConditionsDto)
  conditions?: NotificationRuleConditionsDto;

  @IsArray()
  @IsUUID('4', { each: true })
  notificationIds!: string[];

  /** Issue tracker targets to file matching incidents into. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_INTEGRATION_TARGETS_PER_RULE)
  @IsUUID('4', { each: true })
  integrationTargetIds?: string[];

  @IsOptional()
  @IsUUID('4')
  escalationPolicyId?: string | null;

  /** Keep evaluating later rules after this one matched (fan-out). */
  @IsOptional()
  @IsBoolean()
  continueEvaluating?: boolean;
}

export class UpdateNotificationRuleDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationRuleConditionsDto)
  conditions?: NotificationRuleConditionsDto;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  notificationIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_INTEGRATION_TARGETS_PER_RULE)
  @IsUUID('4', { each: true })
  integrationTargetIds?: string[];

  @IsOptional()
  @IsUUID('4')
  escalationPolicyId?: string | null;

  @IsOptional()
  @IsBoolean()
  continueEvaluating?: boolean;
}
