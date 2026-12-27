// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';
import {
  IntegrationAuthVariant,
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
  IntegrationProvider,
} from '@statter/database';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class IntegrationConnectionResponseDto {
  @Expose()
  id!: string;

  @Expose()
  workspaceId!: string;

  @ApiProperty({ enum: IntegrationProvider })
  @Expose()
  provider!: IntegrationProvider;

  @Expose()
  name!: string;

  @ApiProperty({ enum: IntegrationConnectionStatus })
  @Expose()
  status!: IntegrationConnectionStatus;

  @Expose()
  baseUrl!: string | null;

  /** How this connection authenticates: an app the workspace created. */
  @ApiProperty({ enum: IntegrationAuthVariant })
  @Expose()
  @Transform(({ obj }) => (obj as IntegrationConnectionOrm).settings?.authVariant)
  authVariant!: IntegrationAuthVariant;

  @Expose()
  @Transform(({ obj }) => (obj as IntegrationConnectionOrm).settings?.appSlug ?? null)
  appSlug!: string | null;

  @Expose()
  @Transform(({ obj }) => (obj as IntegrationConnectionOrm).settings?.groups ?? [])
  groups!: string[];

  @Expose()
  externalAccountName!: string | null;

  @Expose()
  lastError!: string | null;

  @Expose()
  lastErrorAt!: Date | null;

  @Expose()
  createdById!: string | null;

  /** When a delivery of this connection last succeeded; null before the first one. */
  @ApiProperty({ type: Date, nullable: true })
  @Expose()
  lastDeliveredAt!: Date | null;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
