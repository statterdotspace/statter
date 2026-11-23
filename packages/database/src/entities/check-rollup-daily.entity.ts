import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { MonitorOrm } from './monitor.entity';
import { MonitorRegion } from './enums';

@Entity('check_rollups_daily')
@Unique('UQ_check_rollups_daily_monitor_region_day', ['monitorId', 'region', 'day'])
@Index('IDX_check_rollups_daily_monitor_day', ['monitorId', 'day'])
export class CheckRollupDailyOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'monitor_id', type: 'uuid' })
  monitorId!: string;

  @ManyToOne(() => MonitorOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'monitor_id' })
  monitor!: MonitorOrm;

  @Column({ type: 'enum', enum: MonitorRegion })
  region!: MonitorRegion;

  /** UTC date (YYYY-MM-DD). */
  @Column({ type: 'date' })
  day!: string;

  // Check counts
  @Column({ name: 'total_checks', type: 'int', default: 0 })
  totalChecks!: number;

  @Column({ name: 'up_checks', type: 'int', default: 0 })
  upChecks!: number;

  @Column({ name: 'down_checks', type: 'int', default: 0 })
  downChecks!: number;

  @Column({ name: 'degraded_checks', type: 'int', default: 0 })
  degradedChecks!: number;

  @Column({ name: 'timeout_checks', type: 'int', default: 0 })
  timeoutChecks!: number;

  // Time-weighted availability, split by UTC day
  @Column({ name: 'observed_seconds', type: 'numeric', precision: 14, scale: 3, default: 0 })
  observedSeconds!: string;

  @Column({ name: 'down_seconds', type: 'numeric', precision: 14, scale: 3, default: 0 })
  downSeconds!: string;

  /** Tracked separately: SLO excludes degraded time, uptime includes it. */
  @Column({ name: 'degraded_seconds', type: 'numeric', precision: 14, scale: 3, default: 0 })
  degradedSeconds!: string;

  // Latency for up/degraded checks; sum and count preserve accurate averages
  @Column({ name: 'latency_samples', type: 'int', default: 0 })
  latencySamples!: number;

  @Column({ name: 'latency_sum_ms', type: 'bigint', default: 0 })
  latencySumMs!: string;

  @Column({ name: 'latency_min_ms', type: 'int', nullable: true })
  latencyMinMs!: number | null;

  @Column({ name: 'latency_max_ms', type: 'int', nullable: true })
  latencyMaxMs!: number | null;

  @Column({ name: 'latency_p50_ms', type: 'int', nullable: true })
  latencyP50Ms!: number | null;

  @Column({ name: 'latency_p95_ms', type: 'int', nullable: true })
  latencyP95Ms!: number | null;

  @Column({ name: 'latency_p99_ms', type: 'int', nullable: true })
  latencyP99Ms!: number | null;

  // JSONB distributions, aggregated by key
  /** HTTP status counts, including n/a. */
  @Column({ name: 'status_code_counts', type: 'jsonb', default: () => "'{}'::jsonb" })
  statusCodeCounts!: Record<string, number>;

  /** Failure category counts. */
  @Column({ name: 'failure_reason_counts', type: 'jsonb', default: () => "'{}'::jsonb" })
  failureReasonCounts!: Record<string, number>;

  /** Latency bucket counts for successful checks. */
  @Column({ name: 'latency_bucket_counts', type: 'jsonb', default: () => "'{}'::jsonb" })
  latencyBucketCounts!: Record<string, number>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
