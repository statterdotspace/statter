import { EscalationTargetVariant } from '@statter/database';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class EscalationTargetDto {
  @IsEnum(EscalationTargetVariant)
  variant!: EscalationTargetVariant;

  @ValidateIf((dto: EscalationTargetDto) => dto.variant === EscalationTargetVariant.NOTIFICATION)
  @IsUUID('4')
  notificationId?: string;

  @ValidateIf((dto: EscalationTargetDto) => dto.variant === EscalationTargetVariant.ON_CALL)
  @IsUUID('4')
  scheduleId?: string;
}

export class EscalationTierDto {
  @IsInt()
  @Min(1)
  order!: number;

  /** Minutes to wait after the previous tier before this one fires. */
  @IsInt()
  @Min(0)
  @Max(1440)
  delayMinutes!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EscalationTargetDto)
  targets!: EscalationTargetDto[];
}

export class CreateEscalationPolicyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EscalationTierDto)
  tiers!: EscalationTierDto[];

  /** Walk the chain again this many times if nobody ever acknowledges. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  repeatTimes?: number;
}

export class UpdateEscalationPolicyDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EscalationTierDto)
  tiers?: EscalationTierDto[];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  repeatTimes?: number;
}
