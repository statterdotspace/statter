import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';
import { CurrentPasswordDto } from './current-password.dto';
import { NullablePatchField, PatchField } from './optional-field.decorators';

export class UpdateOAuthSettingsDto extends CurrentPasswordDto {
  @ApiPropertyOptional({ description: 'Offer this sign-in provider. Needs a client id and secret.' })
  @PatchField()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ maxLength: 255 })
  @PatchField()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  clientId?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    writeOnly: true,
    description:
      'Write-only. Omit to keep the stored secret, a string to replace it, `null` to clear it. An empty string is rejected.',
  })
  @NullablePatchField()
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  clientSecret?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Callback URL registered at the provider. Omit to keep, `null` to use `<FRONTEND_URL>/api/auth/<provider>/callback`.',
  })
  @NullablePatchField()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  redirectUri?: string | null;
}
