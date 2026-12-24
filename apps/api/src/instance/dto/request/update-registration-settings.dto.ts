import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateRegistrationSettingsDto {
  @ApiProperty({ description: 'Anyone may create an account (otherwise: first admin and invitations only).' })
  @IsBoolean()
  registrationOpen!: boolean;
}
