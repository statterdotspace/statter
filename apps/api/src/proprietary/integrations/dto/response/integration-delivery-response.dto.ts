// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';
import { IntegrationDeliveryVariant, IntegrationDeliveryStatus } from '@statter/database';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class IntegrationDeliveryResponseDto {
  @Expose()
  id!: string;

  @Expose()
  connectionId!: string;

  @Expose()
  targetId!: string | null;

  @Expose()
  incidentId!: string;

  @ApiProperty({ enum: IntegrationDeliveryVariant })
  @Expose()
  variant!: IntegrationDeliveryVariant;

  @ApiProperty({ enum: IntegrationDeliveryStatus })
  @Expose()
  status!: IntegrationDeliveryStatus;

  @Expose()
  attempts!: number;

  @Expose()
  maxAttempts!: number;

  @Expose()
  nextAttemptAt!: Date;

  @Expose()
  lastError!: string | null;

  @Expose()
  lastStatusCode!: number | null;

  @Expose()
  externalRef!: string | null;

  @Expose()
  completedAt!: Date | null;

  @Expose()
  createdAt!: Date;
}
