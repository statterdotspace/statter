import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { StatusPageIncidentOrm } from './status-page-incident.entity';
import { UserOrm } from './user.entity';
import { StatusPageIncidentStatus } from './enums';

/** One timeline entry on an incident. Updates are append-only. */
@Entity('status_page_incident_updates')
@Index(['incidentId', 'createdAt'])
export class StatusPageIncidentUpdateOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'incident_id', type: 'uuid' })
  incidentId!: string;

  @ManyToOne(() => StatusPageIncidentOrm, (incident) => incident.updates, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'incident_id' })
  incident!: StatusPageIncidentOrm;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm | null;

  /** Stage the incident moved to with this update. */
  @Column({ type: 'enum', enum: StatusPageIncidentStatus })
  status!: StatusPageIncidentStatus;

  @Column({ type: 'text' })
  body!: string;

  /** Whether subscribers were notified when this update was published. */
  @Column({ name: 'notify_subscribers', type: 'boolean', default: true })
  notifySubscribers!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
