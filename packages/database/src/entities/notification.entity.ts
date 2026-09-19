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
import { NotificationChannel } from './enums';
import type { QuietHours } from './types';

/**
 * One delivery destination. A workspace may hold several per channel — the
 * payments Slack channel and the marketing one are different destinations that
 * routing rules aim at independently.
 */
@Entity('notifications')
@Index(['workspaceId', 'channel'])
export class NotificationOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ type: 'enum', enum: NotificationChannel })
  channel!: NotificationChannel;

  /** Label shown in routing rules, e.g. "#payments-oncall". */
  @Column({ type: 'varchar', length: 255, nullable: true })
  name!: string | null;

  @Column({ type: 'jsonb', default: {} })
  config!: Record<string, unknown>;

  @Column({ type: 'boolean', default: true })
  enabled!: boolean;

  /**
   * When this destination is allowed to make noise. Null = always. Incidents
   * below `minSeverity` are held back during the window; anything at or above
   * it rings through.
   */
  @Column({ name: 'quiet_hours', type: 'jsonb', nullable: true })
  quietHours!: QuietHours | null;
}
