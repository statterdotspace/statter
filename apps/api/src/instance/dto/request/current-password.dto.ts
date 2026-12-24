import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { PatchField } from './optional-field.decorators';

/** Base of the requests that may change a credential: those need the caller's own password. */
export abstract class CurrentPasswordDto {
  @ApiPropertyOptional({
    description:
      'The caller’s current password. Required to change SMTP host/user/password/secure/requireTls, the Resend key or an OAuth client id/secret, for administrators that have a password. Ignored otherwise.',
    writeOnly: true,
  })
  @PatchField()
  @IsString()
  @MaxLength(1024)
  currentPassword?: string;
}
