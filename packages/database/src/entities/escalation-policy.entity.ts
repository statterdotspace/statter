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
import { EscalationTargetVariant } from './enums';

/** One destination inside a tier. */
export interface EscalationTarget {
  variant: EscalationTargetVariant;
  /** Set when variant = NOTIFICATION. */
  notificationId?: string;
  /** Set when variant = ON_CALL. */
  scheduleId?: string;
}

/**
 * A rung of the ladder. `delayMinutes` is measured from the previous tier, so
 * a chain of 0 → 5 → 15 pages the primary immediately, the secondary five
 * minutes later, and the whole rotation fifteen minutes after that.
 */
export interface EscalationTier {
  order: number;
  delayMinutes: number;
  targets: EscalationTarget[];
}

/**
 * How an unacknowledged incident works its way up. Each tier fires only if the
 * previous one stayed silent, and the whole chain stops the moment anyone
 * acknowledges the incident.
 */
@Entity('escalation_policies')
@Index(['workspaceId', 'isDefault'])
export class EscalationPolicyOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** Applied to incidents no routing rule named a policy for. */
  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault!: boolean;

  @Column({ type: 'jsonb', default: [] })
  tiers!: EscalationTier[];

  /**
   * How many times to walk the chain again if it runs out with the incident
   * still unacknowledged. 0 = give up after the last tier.
   */
  @Column({ name: 'repeat_times', type: 'int', default: 0 })
  repeatTimes!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
