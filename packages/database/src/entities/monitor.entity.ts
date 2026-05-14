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
import { ProjectOrm } from './project.entity';
import { WorkspaceOrm } from './workspace.entity';
import { CheckOrm } from './check.entity';
import { MonitorRegion, MonitorStatus, MonitorType } from './enums';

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

  @Index()
  @Column({ name: 'project_id', type: 'uuid' })
  projectId!: string;

  @ManyToOne(() => ProjectOrm, (project) => project.monitors, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'project_id' })
  project!: ProjectOrm;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById?: string;

  @ManyToOne(() => UserOrm, (user) => user.createdMonitors, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm;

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

  @Index()
  @Column({ type: 'enum', enum: MonitorRegion })
  region!: MonitorRegion;

  @Column({ name: 'interval_seconds', type: 'int', default: 60 })
  intervalSeconds!: number;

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

  @Column({ name: 'degraded_threshold_ms', type: 'int', nullable: true, default: null })
  degradedThresholdMs!: number | null;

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
