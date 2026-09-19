import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { WorkspaceMemberOrm } from './workspace-member.entity';
import { InvitationOrm } from './invitations.entity';
import { ProjectOrm } from './project.entity';
import { SubscriptionOrm } from './subscription.entity';
import { WorkspaceLimitOrm } from './workspace-limit.entity';

@Entity('workspaces')
export class WorkspaceOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date | null;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'varchar', length: 255 })
  slug!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  logoUrl!: string | null;

  @Index({ unique: true })
  @Column({ name: 'invite_code', type: 'varchar', length: 255 })
  inviteCode!: string;

  /**
   * Billing subscription — the source of truth for the workspace's plan. Absent
   * for free workspaces. Resolve the effective plan with `getEffectivePlan`
   * rather than reading `subscription.plan` directly (status matters).
   */
  @OneToOne(() => SubscriptionOrm, (subscription) => subscription.workspace)
  subscription?: SubscriptionOrm | null;

  /** Resource ceilings for this workspace. Seeded from the plan, overridable. */
  @OneToOne(() => WorkspaceLimitOrm, (limits) => limits.workspace)
  limits?: WorkspaceLimitOrm | null;

  @OneToMany(() => WorkspaceMemberOrm, (member) => member.workspace)
  members!: WorkspaceMemberOrm[];

  membersCount?: number;

  @OneToMany(() => InvitationOrm, (invitation) => invitation.workspace)
  invitations!: InvitationOrm[];

  @OneToMany(() => ProjectOrm, (project) => project.workspace)
  projects!: ProjectOrm[];
}
