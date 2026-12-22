// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export type AuditLogExportFormat = 'csv' | 'json';

export class ExportAuditLogsQueryDto {
  @ApiPropertyOptional({ enum: ['csv', 'json'], default: 'csv' })
  @IsOptional()
  @IsIn(['csv', 'json'])
  format?: AuditLogExportFormat;

  @ApiPropertyOptional({ description: 'Exact action name, e.g. `monitor.created`.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Only entries performed by this user.' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Case-insensitive partial match on action, user email or target label.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Inclusive lower bound, ISO 8601.' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'Inclusive upper bound, ISO 8601.' })
  @IsOptional()
  @IsDateString()
  to?: string;
}
