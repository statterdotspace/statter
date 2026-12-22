// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';

export class AuditLogListMetaDto {
  @ApiProperty({ minimum: 1 })
  page!: number;

  @ApiProperty({ minimum: 1 })
  perPage!: number;

  @ApiProperty({ description: 'Entries matching the filters across all pages.' })
  total!: number;

  @ApiProperty({ minimum: 1 })
  totalPages!: number;
}
