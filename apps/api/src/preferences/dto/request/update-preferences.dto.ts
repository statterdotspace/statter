import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { ListDisplayPreferences } from '@statter/database';

export class ListDisplayPreferencesDto implements ListDisplayPreferences {
  @IsString()
  @MaxLength(64)
  sortBy!: string;

  @IsIn(['ASC', 'DESC'])
  sortOrder!: 'ASC' | 'DESC';

  @IsIn(['cards', 'rows'])
  viewMode!: 'cards' | 'rows';

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  displayProperties!: string[];
}

/**
 * Every field is optional so a caller can patch one list's display slice without
 * resending the rest; the service merges what it receives over the stored value.
 */
export class UpdatePreferencesDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => ListDisplayPreferencesDto)
  monitorsDisplay?: ListDisplayPreferencesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ListDisplayPreferencesDto)
  incidentsDisplay?: ListDisplayPreferencesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ListDisplayPreferencesDto)
  maintenanceDisplay?: ListDisplayPreferencesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ListDisplayPreferencesDto)
  membersDisplay?: ListDisplayPreferencesDto;
}
