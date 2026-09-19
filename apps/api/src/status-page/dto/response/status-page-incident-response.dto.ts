import { Exclude, Expose, Transform, Type } from 'class-transformer';
import {
  StatusPageComponentOrm,
  StatusPageIncidentImpact,
  StatusPageIncidentStatus,
} from '@statter/database';

@Exclude()
export class StatusPageIncidentUpdateResponseDto {
  @Expose() id!: string;
  @Expose() incidentId!: string;
  @Expose() createdById!: string | null;
  @Expose() status!: StatusPageIncidentStatus;
  @Expose() body!: string;
  @Expose() notifySubscribers!: boolean;
  @Expose() createdAt!: Date;
}

@Exclude()
export class StatusPageIncidentResponseDto {
  @Expose() id!: string;
  @Expose() statusPageId!: string;
  @Expose() workspaceId!: string;
  @Expose() createdById!: string | null;
  @Expose() sourceIncidentId!: string | null;
  @Expose() title!: string;
  @Expose() status!: StatusPageIncidentStatus;
  @Expose() impact!: StatusPageIncidentImpact;
  @Expose() startedAt!: Date;
  @Expose() resolvedAt!: Date | null;

  /** Flattened to ids — the editor already holds the component list. */
  @Expose()
  @Transform(({ obj }) =>
    ((obj as { components?: StatusPageComponentOrm[] }).components ?? []).map(
      (component) => component.id
    )
  )
  componentIds!: string[];

  @Expose()
  @Type(() => StatusPageIncidentUpdateResponseDto)
  updates!: StatusPageIncidentUpdateResponseDto[];

  @Expose() createdAt!: Date;
  @Expose() updatedAt!: Date;
}
