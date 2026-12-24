import { ApiPropertyOptional } from '@nestjs/swagger';
import { MAIL_DRIVERS, type MailDriver } from '@statter/config';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CurrentPasswordDto } from './current-password.dto';
import { NullablePatchField, PatchField } from './optional-field.decorators';

export class SmtpSettingsPatchDto {
  @ApiPropertyOptional({ example: 'smtp.example.com', description: 'Host name or IP address. Loopback, unspecified and link-local (169.254.0.0/16, fe80::/10) addresses are refused; a relay must be reachable on a private (RFC1918) or Docker network address.' })
  @PatchField()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  @Matches(/^[A-Za-z0-9._:-]+$/, { message: 'host must be a host name or an IP address' })
  host?: string;

  @ApiPropertyOptional({ example: 587, minimum: 1, maximum: 65535 })
  @PatchField()
  @IsInt()
  @Min(1)
  @Max(65535)
  port?: number;

  @ApiPropertyOptional({ description: 'Implicit TLS (usually port 465).' })
  @PatchField()
  @IsBoolean()
  secure?: boolean;

  @ApiPropertyOptional({ description: 'Refuse to send in clear text: STARTTLS is mandatory.' })
  @PatchField()
  @IsBoolean()
  requireTls?: boolean;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Login. Omit to keep, `null` to clear.',
  })
  @NullablePatchField()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  user?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    writeOnly: true,
    description:
      'Write-only. Omit to keep the stored password, a string to replace it, `null` to clear it. An empty string is rejected.',
  })
  @NullablePatchField()
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password?: string | null;
}

export class UpdateMailSettingsDto extends CurrentPasswordDto {
  @ApiPropertyOptional({ enum: MAIL_DRIVERS })
  @PatchField()
  @IsIn(MAIL_DRIVERS)
  driver?: MailDriver;

  @ApiPropertyOptional({ example: 'statter@example.com' })
  @PatchField()
  @IsEmail()
  @MaxLength(254)
  fromEmail?: string;

  @ApiPropertyOptional({ type: SmtpSettingsPatchDto })
  @PatchField()
  @ValidateNested()
  @Type(() => SmtpSettingsPatchDto)
  smtp?: SmtpSettingsPatchDto;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    writeOnly: true,
    description:
      'Write-only. Omit to keep the stored key, a string to replace it, `null` to clear it. An empty string is rejected.',
  })
  @NullablePatchField()
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  resendApiKey?: string | null;

  @ApiPropertyOptional({
    description:
      'Save even if the test email fails. Without it a failed test (422) saves nothing. Use with care: a broken mail setup blocks sign-in for users with 2FA.',
    default: false,
  })
  @PatchField()
  @IsBoolean()
  force?: boolean;
}
