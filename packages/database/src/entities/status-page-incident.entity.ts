import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { StatusPageOrm } from './status-page.entity';
import { StatusPageComponentOrm } from './status-page-component.entity';
import { StatusPageIncidentUpdateOrm } from './status-page-incident-update.entity';
import { UserOrm } from './user.entity';
import { IncidentOrm } from './incident.entity';
import { StatusPageIncidentImpact, StatusPageIncidentStatus } from './enums';

/**
 * A customer-facing incident narrative, distinct from the auto-detected
 * {@link IncidentOrm}: operators write these, choose which components they
 * affect, and publish an update at each stage.
 */
@Entity('status_page_incidents')
@Index(['statusPageId', 'startedAt'])
export class StatusPageIncidentOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'status_page_id', type: 'uuid' })
  statusPageId!: string;

  @ManyToOne(() => StatusPageOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'status_page_id' })
  statusPage!: StatusPageOrm;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm | null;

  /** Optional link back to the monitor incident that prompted this write-up. */
  @Column({ name: 'source_incident_id', type: 'uuid', nullable: true })
  sourceIncidentId!: string | null;

  @ManyToOne(() => IncidentOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'source_incident_id' })
  sourceIncident?: IncidentOrm | null;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Index()
  @Column({
    type: 'enum',
    enum: StatusPageIncidentStatus,
    default: StatusPageIncidentStatus.INVESTIGATING,
  })
  status!: StatusPageIncidentStatus;

  @Column({
    type: 'enum',
    enum: StatusPageIncidentImpact,
    default: StatusPageIncidentImpact.MINOR,
  })
  impact!: StatusPageIncidentImpact;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;

  @ManyToMany(() => StatusPageComponentOrm, { onDelete: 'CASCADE' })
  @JoinTable({
    name: 'status_page_incident_components',
    joinColumn: { name: 'incident_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'component_id', referencedColumnName: 'id' },
  })
  components!: StatusPageComponentOrm[];

  @OneToMany(() => StatusPageIncidentUpdateOrm, (update) => update.incident)
  updates!: StatusPageIncidentUpdateOrm[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
