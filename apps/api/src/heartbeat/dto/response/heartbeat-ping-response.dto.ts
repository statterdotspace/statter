import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/** The acknowledgement a ping endpoint returns to the pinging job. */
@Exclude()
export class HeartbeatPingResponseDto {
  @ApiProperty({ description: 'Always true — the ping was accepted and recorded.' })
  @Expose()
  ok!: boolean;

  @ApiProperty({ format: 'uuid', description: 'The heartbeat monitor the ping belongs to.' })
  @Expose()
  monitorId!: string;

  @ApiProperty({ format: 'date-time', description: 'When the ping was recorded.' })
  @Expose()
  receivedAt!: string;
}
