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
import { UserOrm } from './user.entity';
import { WorkspaceOrm } from './workspace.entity';
import { IntegrationConnectionStatus, IntegrationProvider } from './enums';
import { IntegrationConnectionSettings } from './types';

@Entity('integration_connections')
@Index(['workspaceId', 'provider'])
@Index('idx_integration_connections_provider_account', ['provider', 'externalAccountId'])
export class IntegrationConnectionOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ type: 'enum', enum: IntegrationProvider })
  provider!: IntegrationProvider;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({
    type: 'enum',
    enum: IntegrationConnectionStatus,
    default: IntegrationConnectionStatus.ACTIVE,
  })
  status!: IntegrationConnectionStatus;

  @Column({ name: 'base_url', type: 'varchar', length: 512, nullable: true })
  baseUrl!: string | null;

  @Column({ name: 'external_account_id', type: 'varchar', length: 255, nullable: true })
  externalAccountId!: string | null;

  @Column({ name: 'external_account_name', type: 'varchar', length: 255, nullable: true })
  externalAccountName!: string | null;

  @Column({ type: 'text', select: false })
  credentials!: string;

  @Column({ name: 'webhook_secret', type: 'text', select: false })
  webhookSecret!: string;

  @Column({ type: 'jsonb', default: {} })
  settings!: IntegrationConnectionSettings;

  @Column({ name: 'last_error', type: 'varchar', length: 1000, nullable: true })
  lastError!: string | null;

  @Column({ name: 'last_error_at', type: 'timestamptz', nullable: true })
  lastErrorAt!: Date | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
