import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { transformEmailInput } from '../../helpers/email-transform';

export class VerifyRegistrationDto {
  @Transform(transformEmailInput)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @Length(6, 6)
  code!: string;
}
