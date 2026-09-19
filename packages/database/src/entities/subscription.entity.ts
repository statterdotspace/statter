import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Index,
} from 'typeorm';
import { WorkspaceOrm } from './workspace.entity';
import { SubscriptionStatus, WorkspacePlan } from './enums';

@Entity('subscriptions')
export class SubscriptionOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @OneToOne(() => WorkspaceOrm, (workspace) => workspace.subscription, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ name: 'paddle_customer_id', type: 'varchar', nullable: true })
  paddleCustomerId!: string | null;

  @Index()
  @Column({ name: 'paddle_subscription_id', type: 'varchar', nullable: true })
  paddleSubscriptionId!: string | null;

  @Column({ name: 'paddle_price_id', type: 'varchar', nullable: true })
  paddlePriceId!: string | null;

  /**
   * The plan this subscription is for, resolved from `paddlePriceId` at write
   * time. This is the source of truth for the workspace's entitlement, but read
   * it through `getEffectivePlan` — a `past_due`/`canceled` subscription may
   * report a plan while granting only Free access.
   */
  @Column({ type: 'enum', enum: WorkspacePlan, default: WorkspacePlan.FREE })
  plan!: WorkspacePlan;

  @Column({ type: 'enum', enum: SubscriptionStatus, default: SubscriptionStatus.ACTIVE })
  status!: SubscriptionStatus;

  @Column({ name: 'current_period_end', type: 'timestamptz', nullable: true })
  currentPeriodEnd!: Date | null;

  @Column({ name: 'cancel_at_period_end', type: 'boolean', default: false })
  cancelAtPeriodEnd!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
