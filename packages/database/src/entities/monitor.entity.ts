// src/monitors/entities/monitor.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Index,
} from 'typeorm';
import { UserOrm } from './user.entity';
import { WorkspaceOrm } from './workspace.entity';
import { CheckOrm } from './check.entity';
import { MonitorTagOrm } from './monitor-tag.entity';
import { MonitorEnvironment, MonitorRegion, MonitorStatus, MonitorType } from './enums';
import type { LatencyBudgetConfig } from './types';

@Entity('monitors')
export class MonitorOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById?: string;

  @Index()
  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId?: string | null;

  @ManyToOne(() => UserOrm, (user) => user.createdMonitors, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm;

  @ManyToOne(() => MonitorOrm, (monitor) => monitor.children, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'parent_id' })
  parent?: MonitorOrm | null;

  @OneToMany(() => MonitorOrm, (monitor) => monitor.parent)
  children!: MonitorOrm[];

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'varchar', nullable: true })
  url?: string | null;

  // Registrable domain derived from `url` (e.g. api.example.com → example.com),
  // used to group/filter monitors that share a domain across subdomains.
  @Index()
  @Column({ type: 'varchar', nullable: true })
  domain?: string | null;

  @Column({ type: 'enum', enum: MonitorType })
  type!: MonitorType;

  @Column({ type: 'jsonb', nullable: true })
  config?: Record<string, unknown> | null;

  @Index('IDX_monitors_regions', { synchronize: false })
  @Column({ type: 'enum', enum: MonitorRegion, array: true, default: () => `'{}'` })
  regions!: MonitorRegion[];

  @Column({ name: 'interval_seconds', type: 'int', default: 60 })
  intervalSeconds!: number;

  @Column({ name: 'failure_threshold', type: 'int', default: 3 })
  failureThreshold!: number;

  @Column({ name: 'recovery_threshold', type: 'int', default: 3 })
  recoveryThreshold!: number;

  @Column({ name: 'timeout_ms', type: 'int', default: 10000 })
  timeoutMs!: number;

  @Column({ name: 'expected_status', type: 'int', nullable: true, default: 200 })
  expectedStatus?: number | null;

  @Index()
  @Column({
    type: 'enum',
    enum: MonitorStatus,
    default: MonitorStatus.ACTIVE,
  })
  status!: MonitorStatus;

  @Column({ name: 'last_check_at', type: 'timestamptz', nullable: true })
  lastCheckAt?: Date | null;

  @Column({ name: 'last_status', type: 'varchar', nullable: true })
  lastStatus?: string | null;

  @Column({ name: 'last_latency_ms', type: 'int', nullable: true })
  lastLatencyMs?: number | null;

  @Column({ name: 'ssl_expires_at', type: 'timestamptz', nullable: true })
  sslExpiresAt?: Date | null;

  @Column({ name: 'last_queued_at', type: 'timestamptz', nullable: true })
  lastQueuedAt?: Date | null;

  /**
   * Heartbeat monitors only: the secret that authenticates an inbound ping,
   * carried in the ping URL. Unique and indexed so a ping can be resolved to
   * its monitor by token alone. Null for every pull-based monitor type.
   */
  @Index('IDX_monitors_ping_token', { unique: true, where: '"ping_token" IS NOT NULL' })
  @Column({ name: 'ping_token', type: 'varchar', nullable: true })
  pingToken?: string | null;

  /**
   * Heartbeat monitors only: when the last successful ping arrived. The
   * overdue detector measures the deadline from here (or `created_at` when a
   * monitor has never pinged).
   */
  @Column({ name: 'last_ping_at', type: 'timestamptz', nullable: true })
  lastPingAt?: Date | null;

  @Column({ name: 'degraded_threshold_ms', type: 'int', nullable: true, default: null })
  degradedThresholdMs!: number | null;

  /**
   * Deployment stage this monitor watches. One of the routing conditions —
   * a production outage can page while staging posts to a channel.
   */
  @Index()
  @Column({
    type: 'enum',
    enum: MonitorEnvironment,
    default: MonitorEnvironment.PRODUCTION,
  })
  environment!: MonitorEnvironment;

  /**
   * Labels attached to this monitor, used for grouping and by notification
   * routing rules. Normalised into `monitor_tags` / `tags` rather than an
   * inline array.
   */
  @OneToMany(() => MonitorTagOrm, (link) => link.monitor)
  tagLinks!: MonitorTagOrm[];

  /**
   * Treat sustained slowness as the outage it usually becomes: when the
   * budget is broken for `forConsecutiveChecks` in a row, an incident opens
   * and notifies exactly as a hard failure would.
   */
  @Column({ name: 'latency_budget', type: 'jsonb', nullable: true })
  latencyBudget!: LatencyBudgetConfig | null;

  /** Consecutive checks that breached the latency budget. */
  @Column({ name: 'consecutive_latency_breaches', type: 'int', default: 0 })
  consecutiveLatencyBreaches!: number;

  @Column({ name: 'consecutive_failures', type: 'int', default: 0 })
  consecutiveFailures!: number;

  @Column({ name: 'consecutive_successes', type: 'int', default: 0 })
  consecutiveSuccesses!: number;

  @Column({ name: 'active_incident_id', type: 'uuid', nullable: true })
  activeIncidentId!: string | null;

  @Column({
    name: 'slo_target_pct',
    type: 'float',
    default: 99.9,
  })
  sloTargetPct!: number;

  @OneToMany(() => CheckOrm, (check) => check.monitor)
  checks!: CheckOrm[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
