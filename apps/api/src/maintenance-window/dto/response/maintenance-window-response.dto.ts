import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class MaintenanceWindowResponseDto {
  @Expose() id!: string;
  @Expose() workspaceId!: string;
  @Expose() monitorId!: string | null;
  @Expose() createdById!: string | null;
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
