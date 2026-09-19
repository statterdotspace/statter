import { IncidentSeverity } from '@statter/database';
import { IsEnum } from 'class-validator';

export class UpdateIncidentSeverityDto {
  @IsEnum(IncidentSeverity)
  severity!: IncidentSeverity;
}
