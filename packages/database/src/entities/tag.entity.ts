import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { WorkspaceOrm } from './workspace.entity';
import { MonitorTagOrm } from './monitor-tag.entity';

/**
 * A workspace-scoped label. Tags are the only grouping primitive for monitors
 * (projects were removed): a monitor can carry many, and notification rules
 * route on them. Unique by name within a workspace.
 */
@Entity('tags')
@Unique(['workspaceId', 'name'])
export class TagOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, (workspace) => workspace.tags, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ type: 'varchar', length: 64 })
  name!: string;

  /** Optional display colour (hex, e.g. #2563eb). */
  @Column({ type: 'varchar', length: 9, nullable: true })
  color?: string | null;

  @OneToMany(() => MonitorTagOrm, (link) => link.tag)
  monitorLinks!: MonitorTagOrm[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
