import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { TAG_COLOR_VALUES } from '../../tag-colors.constant';

export class UpdateTagDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name?: string;

  @IsOptional()
  @IsIn(TAG_COLOR_VALUES)
  color?: string | null;
}
