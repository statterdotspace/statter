import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

export class UpdateMaintenanceWindowDto {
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
  @IsUUID('4')
  monitorId?: string | null;

  @IsOptional()
  @IsIn(['once', 'weekly', 'monthly'])
  recurrence?: 'once' | 'weekly' | 'monthly';

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  recurrenceInterval?: number;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  recurrenceWeekdays?: number[] | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  recurrenceMonthDay?: number | null;

  @IsOptional()
  @Matches(TIME_OF_DAY, { message: 'startTime must be HH:mm' })
  startTime?: string | null;

  @IsOptional()
  @Matches(TIME_OF_DAY, { message: 'endTime must be HH:mm' })
  endTime?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string | null;

  /** Announce this window on the workspace's status pages. */
  @IsOptional()
  @IsBoolean()
  publishToStatusPages?: boolean;
}
