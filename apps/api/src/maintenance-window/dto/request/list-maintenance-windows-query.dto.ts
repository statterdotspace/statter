import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export enum MaintenanceWindowsFilter {
  ALL = 'all',
  ACTIVE = 'active',
  UPCOMING = 'upcoming',
  PAST = 'past',
}

export class ListMaintenanceWindowsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage?: number = 10;

  @IsOptional()
  @IsUUID('4')
  monitorId?: string;

  @IsOptional()
  @IsEnum(MaintenanceWindowsFilter)
  filter?: MaintenanceWindowsFilter;
}
