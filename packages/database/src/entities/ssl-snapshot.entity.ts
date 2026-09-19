import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MonitorOrm } from './monitor.entity';
import { SslGrade } from './enums';
import type { SslChainLink } from './types';

/**
 * The latest full TLS inspection of a monitored host — expiry, the whole
 * chain, and the configuration facts a security review asks about. One row per
 * monitor: the check overwrites it daily, and the watchlist reads it.
 */
@Entity('ssl_snapshots')
export class SslSnapshotOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // One row per monitor — uniqueness comes from the one-to-one relation below.
  @Column({ name: 'monitor_id', type: 'uuid' })
  monitorId!: string;

  @OneToOne(() => MonitorOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'monitor_id' })
  monitor!: MonitorOrm;

  @Column({ type: 'varchar', length: 255 })
  host!: string;

  @Column({ type: 'int', default: 443 })
  port!: number;

  @Index()
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ name: 'days_remaining', type: 'int', nullable: true })
  daysRemaining!: number | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  subject!: string | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  issuer!: string | null;

  /** SHA-256 of the leaf — compared against the pin, when one is configured. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  fingerprint256!: string | null;

  /** SAN entries: a certificate covering nine subdomains is tracked as nine. */
  @Column({ type: 'text', array: true, default: () => `'{}'` })
  sans!: string[];

  /** Leaf → intermediates → root, each link with its own expiry and key size. */
  @Column({ type: 'jsonb', default: [] })
  chain!: SslChainLink[];

  @Column({ type: 'varchar', length: 32, nullable: true })
  protocol!: string | null;

  @Column({ name: 'cipher_name', type: 'varchar', length: 128, nullable: true })
  cipherName!: string | null;

  @Column({ name: 'cipher_bits', type: 'int', nullable: true })
  cipherBits!: number | null;

  @Column({ name: 'forward_secrecy', type: 'boolean', default: false })
  forwardSecrecy!: boolean;

  @Column({ type: 'boolean', default: false })
  hsts!: boolean;

  @Column({ name: 'hsts_max_age_seconds', type: 'int', nullable: true })
  hstsMaxAgeSeconds!: number | null;

  @Column({ name: 'ocsp_stapled', type: 'boolean', default: false })
  ocspStapled!: boolean;

  @Column({ name: 'self_signed', type: 'boolean', default: false })
  selfSigned!: boolean;

  @Column({ name: 'hostname_match', type: 'boolean', default: true })
  hostnameMatch!: boolean;

  @Column({ type: 'enum', enum: SslGrade, nullable: true })
  grade!: SslGrade | null;

  @Column({ name: 'grade_score', type: 'int', nullable: true })
  gradeScore!: number | null;

  /** Why the grade is what it is — rendered as-is next to the score. */
  @Column({ name: 'grade_notes', type: 'text', array: true, default: () => `'{}'` })
  gradeNotes!: string[];

  /**
   * The narrowest expiry threshold already warned about, in days. Keeps each
   * rung of the 30/14/7/1 ladder from firing on every daily check.
   */
  @Column({ name: 'last_warned_threshold_days', type: 'int', nullable: true })
  lastWarnedThresholdDays!: number | null;

  @Column({ name: 'checked_at', type: 'timestamptz' })
  checkedAt!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
