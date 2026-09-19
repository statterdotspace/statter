import { IncidentSeverity } from '@statter/database';
import { IsBoolean, IsEnum, IsString, Matches, MaxLength } from 'class-validator';

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * When a destination is allowed to stay silent. Windows may wrap past
 * midnight; anything at or above `minSeverity` rings through regardless.
 */
export class QuietHoursDto {
  @IsBoolean()
  enabled!: boolean;

  @Matches(HH_MM, { message: 'start must be in HH:mm format' })
  start!: string;

  @Matches(HH_MM, { message: 'end must be in HH:mm format' })
  end!: string;

  @IsString()
  @MaxLength(64)
  timezone!: string;

  @IsEnum(IncidentSeverity)
  minSeverity!: IncidentSeverity;
}
