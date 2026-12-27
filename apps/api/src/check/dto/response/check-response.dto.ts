import { ApiProperty } from '@nestjs/swagger';
import { CheckStatus, MonitorRegion } from '@statter/database';
import { MONITOR_REGION_IDS } from '@statter/utils';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CheckResponseDto {
  @Expose()
  id!: string;

  @Expose()
  monitorId!: string;

  @Expose()
  checkedAt!: Date;

  @Expose()
  status!: CheckStatus;

  @Expose()
  statusCode!: number | null;

  @Expose()
  latencyMs!: number | null;

  @Expose()
  @ApiProperty({ enum: MONITOR_REGION_IDS })
  region!: MonitorRegion;

  @Expose()
  responseSizeBytes!: number | null;

  @Expose()
  errorMessage!: string | null;

  // Where the time actually went. Null on check types that cannot measure it.

  @Expose()
  dnsMs!: number | null;

  @Expose()
  tcpMs!: number | null;

  @Expose()
  tlsMs!: number | null;

  @Expose()
  ttfbMs!: number | null;

  @Expose()
  transferMs!: number | null;
}
