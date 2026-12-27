// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const DELIVERY_STATUS_FILTERS = ['succeeded', 'pending', 'dead'] as const;
export type DeliveryStatusFilter = (typeof DELIVERY_STATUS_FILTERS)[number];

export class ListDeliveriesQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage = 20;

  @ApiPropertyOptional({
    enum: DELIVERY_STATUS_FILTERS,
    description: '`pending` also covers deliveries being sent right now.',
  })
  @IsOptional()
  @IsIn(DELIVERY_STATUS_FILTERS)
  status?: DeliveryStatusFilter;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Only deliveries of this connection. A connection of another workspace yields none.',
  })
  @IsOptional()
  @IsUUID()
  connectionId?: string;
}
