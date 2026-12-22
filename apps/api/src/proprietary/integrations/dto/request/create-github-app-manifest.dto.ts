// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { GITHUB_ORG_PATTERN } from '../../lib/github-app-manifest';

export class CreateGithubAppManifestDto {
  @ApiPropertyOptional({
    description:
      'GitHub URL. Omit for github.com; any other value is a GitHub Enterprise Server instance (Business plan). https only; private networks are refused.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  baseUrl?: string;

  @ApiPropertyOptional({
    description: 'Create the app under this GitHub organization instead of your own account.',
  })
  @IsOptional()
  @IsString()
  @Matches(GITHUB_ORG_PATTERN, { message: 'org must be a valid GitHub organization name' })
  org?: string;
}
