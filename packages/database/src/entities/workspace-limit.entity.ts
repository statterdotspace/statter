import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { WorkspaceOrm } from './workspace.entity';

/**
 * Per-workspace resource ceilings, one row per workspace.
 *
 * Seeded from the plan's defaults whenever the plan changes (the billing
 * webhook writes it), but stored separately so a single workspace can be given
 * a custom allowance — e.g. a negotiated enterprise deal — without touching the
 * plan itself. The plan (entitlement) lives on the subscription; this holds only
 * the numeric ceilings that were previously columns on `workspaces`.
 */
@Entity('workspace_limits')
export class WorkspaceLimitOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @OneToOne(() => WorkspaceOrm, (workspace) => workspace.limits, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ name: 'max_members', type: 'int', default: 1 })
  maxMembers!: number;

  @Column({ name: 'max_projects', type: 'int', default: 3 })
  maxProjects!: number;

  @Column({ name: 'max_monitors', type: 'int', default: 5 })
  maxMonitors!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
