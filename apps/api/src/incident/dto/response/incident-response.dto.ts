import {
  CheckStatus,
  IncidentSeverity,
  IncidentStatus,
  IncidentTrigger,
} from '@statter/database';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
class IncidentMonitorDto {
  @Expose()
  id!: string;

  @Expose()
  name!: string;

  @Expose()
  url!: string;

  @Expose()
  projectId!: string;
}

@Exclude()
export class IncidentResponseDto {
  @Expose()
  id!: string;

  @Expose()
  monitorId!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  status!: IncidentStatus;

  @Expose()
  cause!: CheckStatus;

  @Expose()
  trigger!: IncidentTrigger;

  @Expose()
  severity!: IncidentSeverity;

  @Expose()
  summary!: string | null;

  @Expose()
  startedAt!: Date;

  @Expose()
  resolvedAt!: Date | null;

  @Expose()
  acknowledgedAt!: Date | null;

  @Expose()
  acknowledgedById!: string | null;

  @Expose()
  assigneeId!: string | null;

  @Expose()
  escalationTier!: number;

  @Expose()
  escalationNextAt!: Date | null;

  @Expose()
  @Type(() => IncidentMonitorDto)
  monitor!: IncidentMonitorDto;
}
