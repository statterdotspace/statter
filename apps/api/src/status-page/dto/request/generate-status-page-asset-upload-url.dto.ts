import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

/** Which branding slot the presigned URL is for. */
export const STATUS_PAGE_ASSET_VARIANTS = ['logo', 'favicon'] as const;
export type StatusPageAssetVariant = (typeof STATUS_PAGE_ASSET_VARIANTS)[number];

export class GenerateStatusPageAssetUploadUrlDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  contentType!: string;

  @IsIn(STATUS_PAGE_ASSET_VARIANTS)
  variant!: StatusPageAssetVariant;
}
