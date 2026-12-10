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
import { IncidentOrm } from './incident.entity';
import { IntegrationConnectionOrm } from './integration-connection.entity';
import { IntegrationTargetOrm } from './integration-target.entity';
import { UserOrm } from './user.entity';
import { IncidentExternalIssueOrigin, IntegrationProvider } from './enums';

@Entity('incident_external_issues')
@Index(['incidentId', 'targetId'], { unique: true, where: '"target_id" IS NOT NULL' })
@Index(['incidentId', 'connectionId', 'externalId'], { unique: true })
@Index(['provider', 'connectionId', 'externalId'])
export class IncidentExternalIssueOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @Index()
  @Column({ name: 'incident_id', type: 'uuid' })
  incidentId!: string;

  @ManyToOne(() => IncidentOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'incident_id' })
  incident?: IncidentOrm;

  @Column({ name: 'connection_id', type: 'uuid', nullable: true })
  connectionId!: string | null;

  @ManyToOne(() => IntegrationConnectionOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'connection_id' })
  connection?: IntegrationConnectionOrm | null;

  @Column({ name: 'target_id', type: 'uuid', nullable: true })
  targetId!: string | null;

  @ManyToOne(() => IntegrationTargetOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'target_id' })
  target?: IntegrationTargetOrm | null;

  @Column({ type: 'enum', enum: IntegrationProvider })
  provider!: IntegrationProvider;

  @Column({ name: 'external_id', type: 'varchar', length: 255 })
  externalId!: string;

  @Column({ name: 'external_key', type: 'varchar', length: 255 })
  externalKey!: string;

  @Column({ name: 'external_url', type: 'varchar', length: 1024 })
  externalUrl!: string;

  @Column({ name: 'external_state', type: 'varchar', length: 64, nullable: true })
  externalState!: string | null;

  @Column({ name: 'external_assignee', type: 'varchar', length: 255, nullable: true })
  externalAssignee!: string | null;

  @Column({ type: 'enum', enum: IncidentExternalIssueOrigin })
  origin!: IncidentExternalIssueOrigin;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm | null;

  @Column({ name: 'last_synced_at', type: 'timestamptz', nullable: true })
  lastSyncedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
