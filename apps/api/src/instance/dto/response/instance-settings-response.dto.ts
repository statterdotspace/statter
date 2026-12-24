import { ApiProperty } from '@nestjs/swagger';
import { MAIL_DRIVERS, type MailDriver } from '@statter/config';
import { Exclude, Expose, Type } from 'class-transformer';
import type { SecretState } from '../../../core/modules/instance-settings/instance-settings.types';

const SECRET_STATES = ['set', 'unset', 'unreadable'] as const;
const SECRET_STATE_DESCRIPTION =
  'Whether a secret is stored. `unreadable`: it exists but cannot be decrypted with the current keys; treated as unset. The value itself is never returned.';

@Exclude()
export class SmtpSettingsResponseDto {
  @Expose()
  @ApiProperty({ example: 'smtp.example.com' })
  host!: string;

  @Expose()
  @ApiProperty({ example: 587 })
  port!: number;

  @Expose()
  @ApiProperty()
  secure!: boolean;

  @Expose()
  @ApiProperty()
  requireTls!: boolean;

  @Expose()
  @ApiProperty({ description: 'Login; empty when none.' })
  user!: string;
}

@Exclude()
export class MailSecretStateResponseDto {
  @Expose()
  @ApiProperty({ enum: SECRET_STATES, description: SECRET_STATE_DESCRIPTION })
  smtpPassword!: SecretState;

  @Expose()
  @ApiProperty({ enum: SECRET_STATES, description: SECRET_STATE_DESCRIPTION })
  resendApiKey!: SecretState;
}

@Exclude()
export class MailSettingsResponseDto {
  @Expose()
  @ApiProperty({ enum: MAIL_DRIVERS })
  driver!: MailDriver;

  @Expose()
  @ApiProperty({ description: 'Sender address; empty when unset.' })
  fromEmail!: string;

  @Expose()
  @ApiProperty({ description: 'Outgoing email is really delivered with these settings.' })
  configured!: boolean;

  @Expose()
  @Type(() => SmtpSettingsResponseDto)
  @ApiProperty({ type: SmtpSettingsResponseDto })
  smtp!: SmtpSettingsResponseDto;

  @Expose()
  @Type(() => MailSecretStateResponseDto)
  @ApiProperty({ type: MailSecretStateResponseDto })
  secretState!: MailSecretStateResponseDto;
}

@Exclude()
export class OAuthSecretStateResponseDto {
  @Expose()
  @ApiProperty({ enum: SECRET_STATES, description: SECRET_STATE_DESCRIPTION })
  clientSecret!: SecretState;
}

@Exclude()
export class OAuthSettingsResponseDto {
  @Expose()
  @ApiProperty()
  enabled!: boolean;

  @Expose()
  @ApiProperty({ description: 'Empty when unset.' })
  clientId!: string;

  @Expose()
  @ApiProperty({ type: String, nullable: true, description: 'The stored override, if any.' })
  redirectUri!: string | null;

  @Expose()
  @ApiProperty({
    example: 'https://statter.example.com/api/auth/google/callback',
    description: 'The URL to register at the provider: the override, or the default one.',
  })
  callbackUrl!: string;

  @Expose()
  @Type(() => OAuthSecretStateResponseDto)
  @ApiProperty({ type: OAuthSecretStateResponseDto })
  secretState!: OAuthSecretStateResponseDto;
}

@Exclude()
export class OAuthProvidersSettingsResponseDto {
  @Expose()
  @Type(() => OAuthSettingsResponseDto)
  @ApiProperty({ type: OAuthSettingsResponseDto })
  google!: OAuthSettingsResponseDto;

  @Expose()
  @Type(() => OAuthSettingsResponseDto)
  @ApiProperty({ type: OAuthSettingsResponseDto })
  github!: OAuthSettingsResponseDto;
}

@Exclude()
export class InstanceSettingsResponseDto {
  @Expose()
  @ApiProperty({ example: true })
  registrationOpen!: boolean;

  @Expose()
  @Type(() => MailSettingsResponseDto)
  @ApiProperty({ type: MailSettingsResponseDto })
  mail!: MailSettingsResponseDto;

  @Expose()
  @Type(() => OAuthProvidersSettingsResponseDto)
  @ApiProperty({ type: OAuthProvidersSettingsResponseDto })
  oauth!: OAuthProvidersSettingsResponseDto;

  @Expose()
  @ApiProperty({ type: Date, nullable: true, description: 'Last change by an administrator.' })
  updatedAt!: Date | null;
}
