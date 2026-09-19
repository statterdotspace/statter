import { CheckStatus, MonitorRegion } from '@statter/database';
import type { SslSnapshotPayload } from '@statter/utils';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCheckResultDto {
  @IsUUID('4')
  monitorId!: string;

  @IsDateString()
  checkedAt!: string;

  @IsEnum(MonitorRegion)
  region: MonitorRegion = MonitorRegion.EU;

  @IsEnum(CheckStatus)
  status!: CheckStatus;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(599)
  statusCode?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  latencyMs?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  responseSizeBytes?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  errorMessage?: string | null;

  // ─── Timing phases ─────────────────────────────────────────────────────────
  // Reported by HTTP(S) checks only; other check types leave them undefined.

  @IsOptional()
  @IsInt()
  @Min(0)
  dnsMs?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  tcpMs?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  tlsMs?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  ttfbMs?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  transferMs?: number | null;

  // ─── TLS inspection ────────────────────────────────────────────────────────

  @IsOptional()
  @IsDateString()
  sslExpiresAt?: string | null;

  /**
   * Full certificate inspection from the ssl checker. Validated structurally
   * rather than field-by-field: it is produced by our own worker behind the
   * internal API key, and the shape is owned by `@statter/utils`.
   */
  @IsOptional()
  @IsObject()
  sslSnapshot?: SslSnapshotPayload | null;
}
