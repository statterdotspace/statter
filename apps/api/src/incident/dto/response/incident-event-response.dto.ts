import { IncidentEventType } from '@statter/database';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
class IncidentEventActorDto {
  @Expose()
  id!: string;

  @Expose()
  email!: string;

  @Expose()
  firstName?: string;

  @Expose()
  lastName?: string;

  @Expose()
  avatarUrl?: string | null;
}

@Exclude()
export class IncidentEventResponseDto {
  @Expose()
  id!: string;

  @Expose()
  incidentId!: string;

  @Expose()
  type!: IncidentEventType;

  @Expose()
  message!: string | null;

  @Expose()
  metadata!: Record<string, unknown> | null;

  @Expose()
  createdAt!: Date;

  /** Null for events the system produced itself (detection, escalation). */
  @Expose()
  @Type(() => IncidentEventActorDto)
  actor!: IncidentEventActorDto | null;
}
