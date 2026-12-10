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
import { IntegrationConnectionOrm } from './integration-connection.entity';
import { IntegrationTargetConfig } from './types';

@Entity('integration_targets')
export class IntegrationTargetOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Index()
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId!: string;

  @ManyToOne(() => IntegrationConnectionOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'connection_id' })
  connection?: IntegrationConnectionOrm;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'container_id', type: 'varchar', length: 255 })
  containerId!: string;

  @Column({ name: 'container_name', type: 'varchar', length: 255, nullable: true })
  containerName!: string | null;

  @Column({ type: 'jsonb' })
  config!: IntegrationTargetConfig;

  @Column({ type: 'boolean', default: true })
  enabled!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
