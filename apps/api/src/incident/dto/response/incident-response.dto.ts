import { CheckStatus, IncidentStatus } from '@statter/database';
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
  startedAt!: Date;

  @Expose()
  resolvedAt!: Date | null;

  @Expose()
  @Type(() => IncidentMonitorDto)
  monitor!: IncidentMonitorDto;
}
