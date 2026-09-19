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
import { OnCallRotationVariant } from './enums';

/** A person in the rotation, in the order they take the pager. */
export interface OnCallParticipant {
  userId: string;
  /**
   * Personal channel to reach them on. Falls back to their account email when
   * omitted, so a rotation works before anyone configures anything.
   */
  notificationId?: string;
}

/** A one-off swap — holidays, illness, "I'll take Tuesday". */
export interface OnCallOverride {
  userId: string;
  /** ISO instant the override starts. */
  from: string;
  /** ISO instant the override ends. */
  to: string;
}

/**
 * Who carries the pager right now. Daily and weekly rotate the participant
 * list at `handoffTime`; follow-the-sun splits each day into equal shifts so a
 * distributed team never gets woken up at 3 a.m.
 */
@Entity('on_call_schedules')
export class OnCallScheduleOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'enum', enum: OnCallRotationVariant, default: OnCallRotationVariant.WEEKLY })
  variant!: OnCallRotationVariant;

  /** IANA timezone the handoff time is interpreted in. */
  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone!: string;

  /** Local time-of-day the pager changes hands, `HH:mm`. Daily/weekly only. */
  @Column({ name: 'handoff_time', type: 'varchar', length: 5, default: '09:00' })
  handoffTime!: string;

  /** Anchor instant the rotation counts shifts from. */
  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  @Column({ type: 'jsonb', default: [] })
  participants!: OnCallParticipant[];

  @Column({ type: 'jsonb', default: [] })
  overrides!: OnCallOverride[];

  @Column({ type: 'boolean', default: true })
  enabled!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
