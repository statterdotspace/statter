import { MonitorEnvironment, MonitorRegion, MonitorStatus, MonitorType } from '@statter/database';
import { ApiProperty } from '@nestjs/swagger';
import { MONITOR_REGION_IDS } from '@statter/utils';
import { Type } from 'class-transformer';
import { LatencyBudgetDto } from './latency-budget.dto';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class UpdateMonitorDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  url?: string;

  @IsOptional()
  @IsEnum(MonitorType)
  type?: MonitorType;

  /** Replaces the whole set of regions the monitor is checked from. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MONITOR_REGION_IDS.length)
  @ArrayUnique()
  @IsIn(MONITOR_REGION_IDS, { each: true })
  @ApiProperty({ enum: MONITOR_REGION_IDS, isArray: true, required: false })
  regions?: MonitorRegion[];

  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(86400)
  intervalSeconds?: number;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(5)
  failureThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(5)
  recoveryThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(120000)
  timeoutMs?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(599)
  expectedStatus?: number;

  @IsOptional()
  @IsEnum(MonitorStatus)
  status?: MonitorStatus;

  @IsOptional()
  @Min(0)
  @Max(100)
  sloTargetPct?: number;

  @IsOptional()
  @IsEnum(MonitorEnvironment)
  environment?: MonitorEnvironment;

  /** Free-form labels used by notification routing rules. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  tags?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => LatencyBudgetDto)
  latencyBudget?: LatencyBudgetDto | null;

  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}
