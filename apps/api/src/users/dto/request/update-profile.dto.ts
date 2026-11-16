import { IsOptional, IsString, IsTimeZone, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @MaxLength(255)
  firstName!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  lastName?: string | null;

  /** IANA timezone every date in the UI is rendered in, e.g. `Europe/Kyiv`. */
  @IsOptional()
  @IsTimeZone()
  @MaxLength(64)
  timezone?: string;
}
