// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { GITLAB_APPLICATION_ID_PATTERN, GITLAB_GROUP_PATTERN } from '../../lib/gitlab-oauth';

export class CreateGitlabAppDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description:
      'GitLab URL. Omit for gitlab.com; any other value is a self-managed instance (Business plan). https only; private networks are refused.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  baseUrl?: string;

  /** The Application ID of the OAuth application created in GitLab. */
  @IsString()
  @Matches(GITLAB_APPLICATION_ID_PATTERN, {
    message: 'applicationId is not a valid GitLab application ID',
  })
  applicationId!: string;

  /** The Application Secret. Stored sealed, never returned. */
  @IsString()
  @MinLength(8)
  @MaxLength(512)
  applicationSecret!: string;

  @ApiPropertyOptional({
    description: 'Restrict the project picker to these groups (group or group/subgroup paths).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @Matches(GITLAB_GROUP_PATTERN, {
    each: true,
    message: 'Each group must be a valid GitLab group path',
  })
  groups?: string[];
}
