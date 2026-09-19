import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { IncidentOrm } from './incident.entity';
import { UserOrm } from './user.entity';
import { IncidentEventType } from './enums';

/**
 * One entry on an incident's timeline. Detection, every notification sent,
 * each escalation tier, acknowledgements, comments and the resolution all land
 * here — so the post-mortem is a read of this table rather than a writing task.
 */
@Entity('incident_events')
@Index(['incidentId', 'createdAt'])
export class IncidentEventOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'incident_id', type: 'uuid' })
  incidentId!: string;

  @ManyToOne(() => IncidentOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'incident_id' })
  incident!: IncidentOrm;

  @Column({ type: 'enum', enum: IncidentEventType })
  type!: IncidentEventType;

  /** Null for events the system produced on its own (detection, escalation). */
  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'actor_id' })
  actor?: UserOrm | null;

  /** Rendered line for the timeline, e.g. "Notified #alerts via slack". */
  @Column({ type: 'text', nullable: true })
  message!: string | null;

  /**
   * Event-specific detail — delivery status codes and timings for `notified`,
   * the tier number for `escalated`, the previous value for `severity_changed`.
   */
  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
