import {
  LatencyBudgetConfig,
  MonitorEnvironment,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '@statter/database';
import { ApiProperty } from '@nestjs/swagger';
import { MONITOR_REGION_IDS, isDatabaseMonitorType, redactDatabaseConfig } from '@statter/utils';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { CheckResponseDto } from '../../../check/dto/response/check-response.dto';

@Exclude()
class MonitorCreatorDto {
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
export class MonitorResponseDto {
  @Expose()
  id!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  createdById?: string;

  /** Filled on the list endpoint only; null once the creator's account is gone. */
  @Expose()
  @Type(() => MonitorCreatorDto)
  createdBy?: MonitorCreatorDto | null;

  @Expose()
  name!: string;

  @Expose()
  description?: string;

  @Expose()
  url?: string | null;

  @Expose()
  domain?: string | null;

  @Expose()
  parentId?: string | null;

  @Expose()
  type!: MonitorType;

  @Expose()
  @Transform(({ obj, value }) =>
    isDatabaseMonitorType((obj as { type: string }).type)
      ? redactDatabaseConfig(value as Record<string, unknown> | null)
      : value
  )
  config?: Record<string, unknown> | null;

  /** Every region this monitor is checked from. */
  @Expose()
  @ApiProperty({ enum: MONITOR_REGION_IDS, isArray: true })
  regions!: MonitorRegion[];

  @Expose()
  intervalSeconds!: number;

  @Expose()
  failureThreshold!: number;

  @Expose()
  recoveryThreshold!: number;

  @Expose()
  timeoutMs!: number;

  @Expose()
  expectedStatus?: number | null;

  @Expose()
  status!: MonitorStatus;

  @Expose()
  sloTargetPct!: number;

  @Expose()
  environment!: MonitorEnvironment;

  @Expose()
  tags!: string[];

  @Expose()
  latencyBudget!: LatencyBudgetConfig | null;

  @Expose()
  lastCheckAt?: Date;

  @Expose()
  lastStatus?: string;

  @Expose()
  lastLatencyMs?: number;

  @Expose()
  sslExpiresAt?: Date;

  /** Heartbeat monitors only: when the last successful ping arrived. */
  @Expose()
  lastPingAt?: Date | null;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;

  @Expose()
  @Type(() => CheckResponseDto)
  lastCheck!: CheckResponseDto | null;

  @Expose()
  uptime30dPct!: number | null;
}
