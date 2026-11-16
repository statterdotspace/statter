import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { MonitorOrm } from './monitor.entity';
import { CheckStatus, MonitorRegion } from './enums';

/**
 * What one region currently thinks of one monitor.
 *
 * Multi-region monitoring is an anti-false-positive mechanism: a monitor is
 * only declared down once several locations agree, so each location needs its
 * own streak rather than one shared counter. A region is "confirmed down" after
 * `failure_threshold` failures of its own, and leaves that state after
 * `recovery_threshold` successes — the hysteresis is what keeps a flapping
 * region from toggling an incident.
 */
@Entity('monitor_region_states')
@Unique('UQ_monitor_region_states_monitor_region', ['monitorId', 'region'])
export class MonitorRegionStateOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'monitor_id', type: 'uuid' })
  monitorId!: string;

  @ManyToOne(() => MonitorOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'monitor_id' })
  monitor!: MonitorOrm;

  @Column({ type: 'enum', enum: MonitorRegion })
  region!: MonitorRegion;

  /** Status of the last check this region reported. */
  @Column({ name: 'last_status', type: 'enum', enum: CheckStatus, nullable: true })
  lastStatus!: CheckStatus | null;

  @Column({ name: 'last_checked_at', type: 'timestamptz', nullable: true })
  lastCheckedAt!: Date | null;

  @Column({ name: 'last_latency_ms', type: 'int', nullable: true })
  lastLatencyMs!: number | null;

  @Column({ name: 'consecutive_failures', type: 'int', default: 0 })
  consecutiveFailures!: number;

  @Column({ name: 'consecutive_successes', type: 'int', default: 0 })
  consecutiveSuccesses!: number;

  /**
   * True once this region's own failure threshold was met — i.e. this region
   * votes "down". Consensus counts these votes, never raw failures.
   */
  @Column({ name: 'is_down', type: 'boolean', default: false })
  isDown!: boolean;

  /**
   * When the current failure streak started. Used to backdate an incident to
   * the moment the earliest confirming region first saw trouble.
   */
  @Column({ name: 'first_failure_at', type: 'timestamptz', nullable: true })
  firstFailureAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
