import { ApiProperty } from '@nestjs/swagger';

export class QueuedResponseDto {
  @ApiProperty({ example: true })
  queued!: boolean;
}
