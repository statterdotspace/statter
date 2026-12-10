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
import { IntegrationDeliveryVariant, IntegrationDeliveryStatus } from './enums';
import { IntegrationDeliveryPayload } from './types';

@Entity('integration_deliveries')
@Index('idx_integration_deliveries_due', ['nextAttemptAt'], {
  where: `"status" IN ('pending', 'in_flight')`,
})
@Index('idx_integration_deliveries_workspace_created_at', ['workspaceId', 'createdAt'])
export class IntegrationDeliveryOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @Index()
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId!: string;

  @ManyToOne(() => IntegrationConnectionOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'connection_id' })
  connection?: IntegrationConnectionOrm;

  @Column({ name: 'target_id', type: 'uuid', nullable: true })
  targetId!: string | null;

  @ManyToOne(() => IntegrationTargetOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'target_id' })
  target?: IntegrationTargetOrm | null;

  @Index()
  @Column({ name: 'incident_id', type: 'uuid' })
  incidentId!: string;

  @ManyToOne(() => IncidentOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'incident_id' })
  incident?: IncidentOrm;

  @Column({ type: 'enum', enum: IntegrationDeliveryVariant })
  variant!: IntegrationDeliveryVariant;

  @Column({
    type: 'enum',
    enum: IntegrationDeliveryStatus,
    default: IntegrationDeliveryStatus.PENDING,
  })
  status!: IntegrationDeliveryStatus;

  @Index({ unique: true })
  @Column({ name: 'dedupe_key', type: 'varchar', length: 255 })
  dedupeKey!: string;

  @Column({ type: 'jsonb' })
  payload!: IntegrationDeliveryPayload;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Column({ name: 'max_attempts', type: 'int', default: 7 })
  maxAttempts!: number;

  @Column({ name: 'next_attempt_at', type: 'timestamptz', default: () => 'now()' })
  nextAttemptAt!: Date;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil!: Date | null;

  @Column({ name: 'last_error', type: 'varchar', length: 1000, nullable: true })
  lastError!: string | null;

  @Column({ name: 'last_status_code', type: 'int', nullable: true })
  lastStatusCode!: number | null;

  @Column({ name: 'external_ref', type: 'varchar', length: 255, nullable: true })
  externalRef!: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
