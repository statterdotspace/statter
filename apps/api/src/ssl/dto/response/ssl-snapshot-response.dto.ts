import { SslChainLink, SslGrade } from '@statter/database';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
class SslSnapshotMonitorDto {
  @Expose()
  id!: string;

  @Expose()
  name!: string;

  @Expose()
  projectId!: string;
}

@Exclude()
export class SslSnapshotResponseDto {
  @Expose()
  id!: string;

  @Expose()
  monitorId!: string;

  @Expose()
  host!: string;

  @Expose()
  port!: number;

  @Expose()
  expiresAt!: Date | null;

  @Expose()
  daysRemaining!: number | null;

  @Expose()
  subject!: string | null;

  @Expose()
  issuer!: string | null;

  @Expose()
  fingerprint256!: string | null;

  @Expose()
  sans!: string[];

  @Expose()
  chain!: SslChainLink[];

  @Expose()
  protocol!: string | null;

  @Expose()
  cipherName!: string | null;

  @Expose()
  cipherBits!: number | null;

  @Expose()
  forwardSecrecy!: boolean;

  @Expose()
  hsts!: boolean;

  @Expose()
  hstsMaxAgeSeconds!: number | null;

  @Expose()
  ocspStapled!: boolean;

  @Expose()
  selfSigned!: boolean;

  @Expose()
  hostnameMatch!: boolean;

  @Expose()
  grade!: SslGrade | null;

  @Expose()
  gradeScore!: number | null;

  @Expose()
  gradeNotes!: string[];

  @Expose()
  checkedAt!: Date;

  @Expose()
  @Type(() => SslSnapshotMonitorDto)
  monitor?: SslSnapshotMonitorDto;
}
