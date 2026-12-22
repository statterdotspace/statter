// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';
import { IntegrationProvider } from '@statter/database';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class IntegrationCapabilitiesResponseDto {
  /** 0 means the plan has no issue tracker integrations. */
  @Expose()
  maxConnections!: number;

  /** Whether self-managed instances may be connected. */
  @Expose()
  selfHosted!: boolean;

  @Expose()
  used!: number;

  /** Redirect URI to enter in the GitLab OAuth application. */
  @Expose()
  gitlabRedirectUri!: string;

  /** Providers that can be connected today. */
  @ApiProperty({ enum: IntegrationProvider, isArray: true })
  @Expose()
  availableProviders!: IntegrationProvider[];
}
