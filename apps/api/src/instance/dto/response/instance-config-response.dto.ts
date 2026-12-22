import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import type { DeploymentMode } from '@statter/utils';

export type InstanceEdition = 'cloud' | 'community' | 'enterprise';

@Exclude()
export class OAuthProvidersResponseDto {
  @Expose()
  @ApiProperty({ description: 'Google sign-in is configured.' })
  google!: boolean;

  @Expose()
  @ApiProperty({ description: 'GitHub sign-in is configured.' })
  github!: boolean;

  @Expose()
  @ApiProperty({ description: 'GitLab sign-in is configured.' })
  gitlab!: boolean;
}

@Exclude()
export class InstanceConfigResponseDto {
  @Expose()
  @ApiProperty({ enum: ['cloud', 'self-hosted'], example: 'cloud' })
  deploymentMode!: DeploymentMode;

  @Expose()
  @ApiProperty({ enum: ['cloud', 'community', 'enterprise'], example: 'cloud' })
  edition!: InstanceEdition;

  @Expose()
  @Type(() => OAuthProvidersResponseDto)
  @ApiProperty({ type: OAuthProvidersResponseDto })
  oauthProviders!: OAuthProvidersResponseDto;

  @Expose()
  @ApiProperty({ type: String, nullable: true, example: 'https://status.example.com' })
  statusPageBaseUrl!: string | null;

  @Expose()
  @ApiProperty({
    description: 'New accounts can be created by anyone (cloud, or opened by the operator).',
  })
  registrationOpen!: boolean;

  @Expose()
  @ApiProperty({
    description:
      'Self-hosted instance with no users yet: the first account becomes the administrator.',
  })
  needsBootstrap!: boolean;

  @Expose()
  @ApiProperty({
    description: 'Outgoing email is delivered (otherwise codes are only written to the API log).',
  })
  mailConfigured!: boolean;

  @Expose()
  @ApiProperty({ description: 'File uploads (avatars, logos) are available.' })
  uploadsEnabled!: boolean;

  @Expose()
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'boolean' },
    description:
      'Licensed features available on this instance. Always all false on cloud, where the workspace plan capabilities apply instead.',
    example: { audit_log: false, sso: false },
  })
  features!: Record<string, boolean>;
}
