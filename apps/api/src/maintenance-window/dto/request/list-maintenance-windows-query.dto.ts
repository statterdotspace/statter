import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export enum MaintenanceWindowsFilter {
  ALL = 'all',
  ACTIVE = 'active',
  UPCOMING = 'upcoming',
  PAST = 'past',
}

export const MAINTENANCE_WINDOW_SORT_FIELDS = ['startsAt', 'endsAt', 'name', 'createdAt'] as const;
export type MaintenanceWindowSortField = (typeof MAINTENANCE_WINDOW_SORT_FIELDS)[number];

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

  @IsOptional()
  @IsDateString()
  startsFrom?: string;

  @IsOptional()
  @IsDateString()
  startsTo?: string;

  @IsOptional()
  @IsIn(MAINTENANCE_WINDOW_SORT_FIELDS)
  sortBy?: MaintenanceWindowSortField;

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';
}
