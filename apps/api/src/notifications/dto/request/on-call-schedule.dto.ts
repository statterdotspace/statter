import { OnCallRotationVariant } from '@statter/database';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

export class OnCallParticipantDto {
  @IsUUID('4')
  userId!: string;

  /** Personal channel; falls back to the user's account email when omitted. */
  @IsOptional()
  @IsUUID('4')
  notificationId?: string;
}

export class OnCallOverrideDto {
  @IsUUID('4')
  userId!: string;

  @IsISO8601()
  from!: string;

  @IsISO8601()
  to!: string;
}

export class CreateOnCallScheduleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsEnum(OnCallRotationVariant)
  variant!: OnCallRotationVariant;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @IsOptional()
  @Matches(HH_MM, { message: 'handoffTime must be in HH:mm format' })
  handoffTime?: string;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OnCallParticipantDto)
  participants!: OnCallParticipantDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OnCallOverrideDto)
  overrides?: OnCallOverrideDto[];

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

export class UpdateOnCallScheduleDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsEnum(OnCallRotationVariant)
  variant?: OnCallRotationVariant;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @IsOptional()
  @Matches(HH_MM, { message: 'handoffTime must be in HH:mm format' })
  handoffTime?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OnCallParticipantDto)
  participants?: OnCallParticipantDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OnCallOverrideDto)
  overrides?: OnCallOverrideDto[];

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
