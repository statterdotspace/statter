import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { WorkspaceOrm } from './workspace.entity';
import { MonitorOrm } from './monitor.entity';
import { UserOrm } from './user.entity';

@Entity('maintenance_windows')
@Index(['workspaceId', 'startsAt'])
@Index(['monitorId', 'startsAt'])
export class MaintenanceWindowOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ name: 'monitor_id', type: 'uuid', nullable: true })
  monitorId!: string | null;

  @ManyToOne(() => MonitorOrm, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'monitor_id' })
  monitor?: MonitorOrm | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm | null;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  /**
   * For `once`: the absolute start of the window.
   * For recurring: the anchor instant — recurrence is only active at/after this
   * point, and its local date anchors the "every N weeks/months" counting.
   */
  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  /**
   * For `once`: the absolute end of the window.
   * For recurring: optional "until" bound (null = repeats indefinitely).
   */
  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt!: Date | null;

  /** Recurrence rule variant. `once` keeps the classic absolute interval behaviour. */
  @Column({ type: 'varchar', default: 'once' })
  recurrence!: 'once' | 'weekly' | 'monthly';

  /** Number of weeks/months between occurrences (e.g. 2 = every 2 weeks). */
  @Column({ name: 'recurrence_interval', type: 'int', default: 1 })
  recurrenceInterval!: number;

  /** Weekdays the window is active on (0 = Sunday … 6 = Saturday). Weekly only. */
  @Column({ name: 'recurrence_weekdays', type: 'int', array: true, nullable: true })
  recurrenceWeekdays!: number[] | null;

  /** Day of month (1–31) the window is active on. Monthly only. */
  @Column({ name: 'recurrence_month_day', type: 'int', nullable: true })
  recurrenceMonthDay!: number | null;

  /** Local time-of-day the window opens each occurrence, `HH:mm`. Recurring only. */
  @Column({ name: 'start_time', type: 'varchar', length: 5, nullable: true })
  startTime!: string | null;

  /** Local time-of-day the window closes each occurrence, `HH:mm`. Recurring only. */
  @Column({ name: 'end_time', type: 'varchar', length: 5, nullable: true })
  endTime!: string | null;

  /** IANA timezone the recurrence rule is evaluated in. Recurring only. */
  @Column({ type: 'varchar', nullable: true })
  timezone!: string | null;

  /**
   * Announce this window on the workspace's status pages: upcoming windows are
   * listed in advance, and while one is active the affected components are
   * reported as under maintenance instead of down.
   */
  @Column({ name: 'publish_to_status_pages', type: 'boolean', default: true })
  publishToStatusPages!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
