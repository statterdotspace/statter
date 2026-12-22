// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';

export class QueuedResponseDto {
  @ApiProperty({ example: true })
  queued!: boolean;
}
