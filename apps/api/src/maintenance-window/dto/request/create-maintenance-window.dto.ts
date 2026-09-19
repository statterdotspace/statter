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
  ValidateIf,
} from 'class-validator';
import { IsAfter } from '../../../core/validators/is-after.validator';

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

const isRecurring = (dto: CreateMaintenanceWindowDto): boolean =>
  dto.recurrence != null && dto.recurrence !== 'once';

export class CreateMaintenanceWindowDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsUUID('4')
  monitorId?: string;

  /** Announce this window on the workspace's status pages. */
  @IsOptional()
  @IsBoolean()
  publishToStatusPages?: boolean;

  @IsOptional()
  @IsIn(['once', 'weekly', 'monthly'])
  recurrence?: 'once' | 'weekly' | 'monthly';

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  // For `once` this is required and must be after startsAt. For recurring rules it
  // is an optional "until" bound (repeats forever when omitted).
  @ValidateIf((dto: CreateMaintenanceWindowDto) => !isRecurring(dto))
  @Type(() => Date)
  @IsDate()
  @IsAfter('startsAt')
  endsAt?: Date | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  recurrenceInterval?: number;

  @ValidateIf((dto: CreateMaintenanceWindowDto) => dto.recurrence === 'weekly')
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  recurrenceWeekdays?: number[];

  @ValidateIf((dto: CreateMaintenanceWindowDto) => dto.recurrence === 'monthly')
  @IsInt()
  @Min(1)
  @Max(31)
  recurrenceMonthDay?: number;

  @ValidateIf(isRecurring)
  @Matches(TIME_OF_DAY, { message: 'startTime must be HH:mm' })
  startTime?: string;

  @ValidateIf(isRecurring)
  @Matches(TIME_OF_DAY, { message: 'endTime must be HH:mm' })
  endTime?: string;

  @ValidateIf(isRecurring)
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
