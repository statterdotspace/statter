// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateIntegrationTargetDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  /** Provider id of the container: `owner/repo` on GitHub. */
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  containerId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  containerName?: string;

  @ApiPropertyOptional({
    description:
      'severityMapping, labels, syncComments, onResolve (comment | close), reuseOpenIssueForMonitor, includeErrorDetails. Validated on save.',
  })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  /** Also create a routing rule sending SEV-1 and SEV-2 incidents to this target. */
  @IsOptional()
  @IsBoolean()
  createRule?: boolean;
}

export class UpdateIntegrationTargetDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
