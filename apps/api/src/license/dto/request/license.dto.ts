import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, MaxLength, MinLength } from 'class-validator';

export class ActivateLicenseDto {
  @ApiProperty({ description: 'The license key issued to you.', writeOnly: true })
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  licenseKey!: string;

  @ApiProperty({
    description: 'One-time code emailed by POST /license/verification.',
    example: '123456',
  })
  @IsString()
  @Length(6, 6)
  code!: string;
}

export class DeactivateLicenseDto {
  @ApiProperty({
    description: 'One-time code emailed by POST /license/verification.',
    example: '123456',
  })
  @IsString()
  @Length(6, 6)
  code!: string;
}
