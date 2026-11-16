import { API_KEY_SCOPE_VALUES, ApiKeyScope } from '@statter/database';
import { ArrayMinSize, ArrayUnique, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateApiKeyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  /** At least one scope — a key that may do nothing is a configuration mistake. */
  @IsEnum(ApiKeyScope, { each: true, message: `Each scope must be one of: ${API_KEY_SCOPE_VALUES.join(', ')}` })
  @ArrayUnique()
  @ArrayMinSize(1)
  scopes!: ApiKeyScope[];

  /** Omit for a key that never expires. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  expiresInDays?: number;
}
