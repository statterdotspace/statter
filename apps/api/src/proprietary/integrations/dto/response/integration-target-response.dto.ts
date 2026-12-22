// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';
import { IntegrationProvider } from '@statter/database';
import type { IntegrationConnectionOrm, IntegrationTargetConfig } from '@statter/database';

@Exclude()
export class IntegrationTargetResponseDto {
  @Expose()
  id!: string;

  @Expose()
  connectionId!: string;

  /** Present when the connection was loaded with the target. */
  @ApiProperty({ enum: IntegrationProvider, nullable: true })
  @Expose()
  @Transform(
    ({ obj }) =>
      (obj as { connection?: IntegrationConnectionOrm | null }).connection?.provider ?? null
  )
  provider!: IntegrationProvider | null;

  @Expose()
  name!: string;

  @Expose()
  containerId!: string;

  @Expose()
  containerName!: string | null;

  @Expose()
  config!: IntegrationTargetConfig;

  @Expose()
  enabled!: boolean;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
