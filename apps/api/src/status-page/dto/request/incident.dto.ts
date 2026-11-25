import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { StatusPageIncidentImpact, StatusPageIncidentStatus } from '@statter/database';

export class CreateStatusPageIncidentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsEnum(StatusPageIncidentStatus)
  status?: StatusPageIncidentStatus;

  @IsOptional()
  @IsEnum(StatusPageIncidentImpact)
  impact?: StatusPageIncidentImpact;

  /** Defaults to now — most incidents are published while they are happening. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startedAt?: Date;

  /** Components this incident affects; drives their public status. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  componentIds?: string[];

  /** First timeline entry. Required so an incident never publishes empty. */
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body!: string;

  @IsOptional()
  @IsBoolean()
  notifySubscribers?: boolean;

  /** Auto-detected incident this write-up corresponds to. */
  @IsOptional()
  @IsUUID('4')
  sourceIncidentId?: string;
}

export class UpdateStatusPageIncidentDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsEnum(StatusPageIncidentImpact)
  impact?: StatusPageIncidentImpact;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startedAt?: Date;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  componentIds?: string[];
}

/** Publishes the next stage of an incident. */
export class CreateStatusPageIncidentUpdateDto {
  @IsEnum(StatusPageIncidentStatus)
  status!: StatusPageIncidentStatus;

  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body!: string;

  @IsOptional()
  @IsBoolean()
  notifySubscribers?: boolean;
}

export class ListStatusPageIncidentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage: number = 20;

  @IsOptional()
  @IsIn([...Object.values(StatusPageIncidentStatus), 'open'])
  status?: StatusPageIncidentStatus | 'open';

  @IsOptional()
  @IsEnum(StatusPageIncidentImpact)
  impact?: StatusPageIncidentImpact;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsIn(['startedAt', 'updatedAt', 'title'])
  sortBy?: 'startedAt' | 'updatedAt' | 'title';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';

  @IsOptional()
  @IsUUID('4')
  sourceIncidentId?: string;
}
