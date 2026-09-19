import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class CreateStatusPageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  /** Public address on the shared host. Derived from `name` when omitted. */
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  @Matches(SLUG_PATTERN, {
    message: 'slug may only contain lowercase letters, numbers and single hyphens',
  })
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  headline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;
}
