import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateStatusPageComponentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  /** Monitor whose checks drive this component. Omit for a label-only entry. */
  @IsOptional()
  @IsUUID('4')
  monitorId?: string;

  @IsOptional()
  @IsUUID('4')
  groupId?: string;

  @IsOptional()
  @IsBoolean()
  showUptime?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;
}

export class UpdateStatusPageComponentDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsUUID('4')
  monitorId?: string | null;

  @IsOptional()
  @IsUUID('4')
  groupId?: string | null;

  @IsOptional()
  @IsBoolean()
  showUptime?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;
}

export class CreateStatusPageGroupDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  collapsedByDefault?: boolean;
}

export class UpdateStatusPageGroupDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  collapsedByDefault?: boolean;
}

class ComponentPlacementDto {
  @IsUUID('4')
  id!: string;

  /** Null moves the component out of every group, to the page's top level. */
  @IsOptional()
  @IsUUID('4')
  groupId?: string | null;

  @IsInt()
  @Min(0)
  position!: number;
}

class GroupPlacementDto {
  @IsUUID('4')
  id!: string;

  @IsInt()
  @Min(0)
  position!: number;
}

/**
 * The complete result of a drag interaction. The client sends the whole
 * arrangement it is now showing, so the server never has to infer a move.
 */
export class ReorderStatusPageLayoutDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ComponentPlacementDto)
  components?: ComponentPlacementDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => GroupPlacementDto)
  groups?: GroupPlacementDto[];
}
