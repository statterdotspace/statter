import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { slugify } from '@statter/utils';
import {
  StatusPageLayout,
  StatusPageTheme,
  StatusPageVisibility,
} from '@statter/database';
import { sanitizeCustomCss } from '../../helpers/sanitize-custom-css';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export class UpdateStatusPageDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? slugify(value) : value))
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
  headline?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  // --- branding -------------------------------------------------------------

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @IsUrl({ require_protocol: true })
  @MaxLength(512)
  logoUrl?: string | null;

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @IsUrl({ require_protocol: true })
  @MaxLength(512)
  faviconUrl?: string | null;

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @Matches(HEX_COLOR_PATTERN, { message: 'brandColor must be a hex colour' })
  brandColor?: string | null;

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @Matches(HEX_COLOR_PATTERN, { message: 'accentColor must be a hex colour' })
  accentColor?: string | null;

  @IsOptional()
  @IsEnum(StatusPageLayout)
  layout?: StatusPageLayout;

  @IsOptional()
  @IsEnum(StatusPageTheme)
  defaultTheme?: StatusPageTheme;

  @IsOptional()
  @IsBoolean()
  themeToggleEnabled?: boolean;

  /** Sanitised on the way in; an empty value clears it. */
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : typeof value === 'string' && value ? sanitizeCustomCss(value).css : null
  )
  @ValidateIf((_dto, value) => value !== null)
  @IsString()
  @MaxLength(20000)
  customCss?: string | null;

  @IsOptional()
  @IsBoolean()
  hideBranding?: boolean;

  // --- access ---------------------------------------------------------------

  @IsOptional()
  @IsEnum(StatusPageVisibility)
  visibility?: StatusPageVisibility;

  /** Plain password; hashed before it is stored. Null clears it. */
  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password?: string | null;

  /** An empty allowlist is normalised to null so it reads as "no restriction". */
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) && value.length === 0 ? null : value))
  @ValidateIf((_dto, value) => value !== null)
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  ipAllowlist?: string[] | null;

  // --- display --------------------------------------------------------------

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  historyDays?: number;

  @IsOptional()
  @IsBoolean()
  showUptimePct?: boolean;

  @IsOptional()
  @IsBoolean()
  showLatencyChart?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @IsUrl({ require_protocol: true })
  @MaxLength(512)
  supportUrl?: string | null;

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @IsEmail()
  @MaxLength(255)
  contactEmail?: string | null;

  @IsOptional()
  @IsBoolean()
  subscriptionsEnabled?: boolean;
}
