// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';
import { IncidentExternalIssueOrigin, IntegrationProvider } from '@statter/database';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class IncidentExternalIssueResponseDto {
  @Expose()
  id!: string;

  @Expose()
  incidentId!: string;

  /** Null once the connection was removed — the link itself is kept as history. */
  @Expose()
  connectionId!: string | null;

  @Expose()
  targetId!: string | null;

  @Expose()
  @Transform(({ obj }) => (obj as { target?: { name?: string } | null }).target?.name ?? null)
  targetName!: string | null;

  @ApiProperty({ enum: IntegrationProvider })
  @Expose()
  provider!: IntegrationProvider;

  @Expose()
  externalKey!: string;

  @Expose()
  externalUrl!: string;

  @Expose()
  externalState!: string | null;

  @Expose()
  externalAssignee!: string | null;

  @ApiProperty({ enum: IncidentExternalIssueOrigin })
  @Expose()
  origin!: IncidentExternalIssueOrigin;

  @Expose()
  lastSyncedAt!: Date | null;

  @Expose()
  createdAt!: Date;
}
