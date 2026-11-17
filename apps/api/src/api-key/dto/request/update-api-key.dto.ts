import { API_KEY_SCOPE_VALUES, ApiKeyScope } from '@statter/database';
import {
  ArrayMinSize,
  ArrayUnique,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateApiKeyDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsEnum(ApiKeyScope, {
    each: true,
    message: `Each scope must be one of: ${API_KEY_SCOPE_VALUES.join(', ')}`,
  })
  @ArrayUnique()
  @ArrayMinSize(1)
  scopes?: ApiKeyScope[];
}
