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
import { IncidentSeverity, IncidentTrigger, MonitorEnvironment } from './enums';

/**
 * Everything a rule can match on. An empty/absent list means "don't care", so
 * a rule with no conditions at all is the catch-all.
 */
export interface NotificationRuleConditions {
  severities?: IncidentSeverity[];
  environments?: MonitorEnvironment[];
  /** Monitor tags — matched as "monitor has at least one of these". */
  tags?: string[];
  monitorIds?: string[];
  triggers?: IncidentTrigger[];
}

/**
 * Where an incident goes, instead of broadcasting to every configured channel.
 * Rules are evaluated by `order` and the first match wins, so a broad
 * catch-all can sit underneath a few specific ones. A rule with `continue`
 * lets evaluation carry on, which is how one incident fans out to several
 * destinations.
 */
@Entity('notification_rules')
@Index(['workspaceId', 'order'])
export class NotificationRuleOrm {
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

  @Column({ type: 'boolean', default: true })
  enabled!: boolean;

  /** Lower runs first. */
  @Column({ name: 'order', type: 'int', default: 0 })
  order!: number;

  @Column({ type: 'jsonb', default: {} })
  conditions!: NotificationRuleConditions;

  /** Channels this rule delivers to. */
  @Column({ name: 'notification_ids', type: 'uuid', array: true, default: () => `'{}'` })
  notificationIds!: string[];

  @Column({
    name: 'integration_target_ids',
    type: 'uuid',
    array: true,
    default: () => `'{}'`,
  })
  integrationTargetIds!: string[];

  /** Arm this escalation ladder when the rule matches. */
  @Column({ name: 'escalation_policy_id', type: 'uuid', nullable: true })
  escalationPolicyId!: string | null;

  /** Keep evaluating later rules after this one matched (fan-out). */
  @Column({ name: 'continue_evaluating', type: 'boolean', default: false })
  continueEvaluating!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
