import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

/** One check dispatched by the scheduler. */
export class CheckJobDto {
  @IsUUID('4')
  jobId!: string;

  @IsUUID('4')
  monitorId!: string;

  @IsUUID('4')
  workspaceId!: string;

  @IsOptional()
  @IsString()
  url?: string | null;

  @IsString()
  type!: string;

  @IsString()
  region!: string;

  @IsInt()
  @Min(1)
  timeoutMs!: number;

  @IsOptional()
  @IsInt()
  expectedStatus?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  degradedThresholdMs?: number | null;

  /** Structural only; the shape is owned by `@statter/utils`. */
  @IsOptional()
  @IsObject()
  latencyBudget?: Record<string, unknown> | null;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown> | null;

  @IsISO8601()
  queuedAt!: string;
}

export class RunChecksDto {
  @IsString()
  region!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CheckJobDto)
  jobs!: CheckJobDto[];
}
