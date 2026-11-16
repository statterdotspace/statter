import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { MonitorOrm } from './monitor.entity';
import { UserOrm } from './user.entity';
import {
  CheckStatus,
  IncidentSeverity,
  IncidentStatus,
  IncidentTrigger,
  MonitorRegion,
} from './enums';

@Entity('incidents')
@Index(['monitorId', 'status'])
@Index(['workspaceId', 'status'])
export class IncidentOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'monitor_id', type: 'uuid' })
  monitorId!: string;

  @ManyToOne(() => MonitorOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'monitor_id' })
  monitor!: MonitorOrm;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @Column({ type: 'enum', enum: IncidentStatus, default: IncidentStatus.OPEN })
  status!: IncidentStatus;

  @Column({ type: 'enum', enum: CheckStatus })
  cause!: CheckStatus;

  /** Which variant of failure opened this — availability, latency budget or TLS. */
  @Column({
    type: 'enum',
    enum: IncidentTrigger,
    default: IncidentTrigger.AVAILABILITY,
  })
  trigger!: IncidentTrigger;

  /** Drives routing, escalation and whether quiet hours apply. */
  @Index()
  @Column({ type: 'enum', enum: IncidentSeverity, default: IncidentSeverity.SEV2 })
  severity!: IncidentSeverity;

  /** Human-readable one-liner, e.g. "Certificate expires in 7 day(s)". */
  @Column({ type: 'text', nullable: true })
  summary!: string | null;

  /**
   * The regions that had independently confirmed the failure when this incident
   * opened. Empty for incidents that are not availability-driven (a latency
   * budget breaks on the aggregate, not in one location).
   */
  @Column({
    name: 'affected_regions',
    type: 'enum',
    enum: MonitorRegion,
    array: true,
    default: () => `'{}'`,
  })
  affectedRegions!: MonitorRegion[];

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;

  // ─── Ownership ─────────────────────────────────────────────────────────────
  // An acknowledgement is what stops the escalation chain: once a human says
  // "I have this", nobody else's phone needs to ring.

  @Column({ name: 'acknowledged_at', type: 'timestamptz', nullable: true })
  acknowledgedAt!: Date | null;

  @Column({ name: 'acknowledged_by_id', type: 'uuid', nullable: true })
  acknowledgedById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'acknowledged_by_id' })
  acknowledgedBy?: UserOrm | null;

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assignee_id' })
  assignee?: UserOrm | null;

  // ─── Escalation state ──────────────────────────────────────────────────────
  // The runner walks these forward once a minute; nulling `escalationNextAt`
  // is what takes an incident out of the chain.

  @Column({ name: 'escalation_policy_id', type: 'uuid', nullable: true })
  escalationPolicyId!: string | null;

  /** Highest tier fired so far. 0 = only the initial notification went out. */
  @Column({ name: 'escalation_tier', type: 'int', default: 0 })
  escalationTier!: number;

  /** When the next tier is due. Null = nothing left to escalate to. */
  @Index()
  @Column({ name: 'escalation_next_at', type: 'timestamptz', nullable: true })
  escalationNextAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
