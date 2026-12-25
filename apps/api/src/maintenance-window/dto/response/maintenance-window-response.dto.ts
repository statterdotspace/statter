import { MonitorType } from '@statter/database';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
class MaintenanceWindowCreatorDto {
  @Expose() id!: string;
  @Expose() email!: string;
  @Expose() firstName?: string;
  @Expose() lastName?: string | null;
  @Expose() avatarUrl?: string | null;
}

@Exclude()
class MaintenanceWindowMonitorDto {
  @Expose() id!: string;
  @Expose() name!: string;
  @Expose() type!: MonitorType;
}

@Exclude()
export class MaintenanceWindowResponseDto {
  @Expose() id!: string;
  @Expose() workspaceId!: string;
  @Expose() monitorId!: string | null;
  /** Filled on the list endpoint only; null for a workspace-wide window. */
  @Expose()
  @Type(() => MaintenanceWindowMonitorDto)
  monitor?: MaintenanceWindowMonitorDto | null;
  @Expose() createdById!: string | null;
  /** Filled on the list endpoint only; null once the creator's account is gone. */
  @Expose()
  @Type(() => MaintenanceWindowCreatorDto)
  createdBy?: MaintenanceWindowCreatorDto | null;
  @Expose() name!: string;
  @Expose() description?: string | null;
  @Expose() startsAt!: Date;
  @Expose() endsAt!: Date | null;
  @Expose() recurrence!: 'once' | 'weekly' | 'monthly';
  @Expose() recurrenceInterval!: number;
  @Expose() recurrenceWeekdays!: number[] | null;
  @Expose() recurrenceMonthDay!: number | null;
  @Expose() startTime!: string | null;
  @Expose() endTime!: string | null;
  @Expose() timezone!: string | null;
  @Expose() publishToStatusPages!: boolean;
  @Expose() createdAt!: Date;
  @Expose() updatedAt!: Date;
}
