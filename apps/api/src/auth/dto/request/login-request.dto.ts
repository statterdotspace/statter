import { IsEmail, IsString, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { transformEmailInput } from '../../helpers/email-transform';

export class LoginRequestDto {
  @Transform(transformEmailInput)
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}
