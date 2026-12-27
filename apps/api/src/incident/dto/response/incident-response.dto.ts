import {
  CheckStatus,
  IncidentSeverity,
  IncidentStatus,
  IncidentTrigger,
  MonitorRegion,
  MonitorType,
} from '@statter/database';
import { ApiProperty } from '@nestjs/swagger';
import { MONITOR_REGION_IDS } from '@statter/utils';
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
  type!: MonitorType;
}

@Exclude()
class IncidentAssigneeDto {
  @Expose()
  id!: string;

  @Expose()
  email!: string;

  @Expose()
  firstName?: string;

  @Expose()
  lastName?: string | null;

  @Expose()
  avatarUrl?: string | null;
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

  /** Regions that had confirmed the failure when the incident opened. */
  @Expose()
  @ApiProperty({ enum: MONITOR_REGION_IDS, isArray: true })
  affectedRegions!: MonitorRegion[];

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

  /** Filled on the list endpoint only; null when unassigned or the account is gone. */
  @Expose()
  @Type(() => IncidentAssigneeDto)
  assignee?: IncidentAssigneeDto | null;

  @Expose()
  escalationTier!: number;

  @Expose()
  escalationNextAt!: Date | null;

  @Expose()
  @Type(() => IncidentMonitorDto)
  monitor!: IncidentMonitorDto;
}
