import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { StatusPageOrm } from './status-page.entity';
import { StatusPageSubscriberChannel, StatusPageSubscriberStatus } from './enums';

/**
 * A visitor who asked to be told about incidents on a page. Subscribers manage
 * themselves through confirm/unsubscribe tokens — operators never curate the
 * list by hand.
 */
@Entity('status_page_subscribers')
@Unique(['statusPageId', 'channel', 'target'])
export class StatusPageSubscriberOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'status_page_id', type: 'uuid' })
  statusPageId!: string;

  @ManyToOne(() => StatusPageOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'status_page_id' })
  statusPage!: StatusPageOrm;

  @Column({ type: 'enum', enum: StatusPageSubscriberChannel })
  channel!: StatusPageSubscriberChannel;

  /**
   * Channel-specific destination: an email address, a Slack incoming-webhook
   * URL, or a Telegram chat id.
   */
  @Column({ type: 'varchar', length: 512 })
  target!: string;

  @Index()
  @Column({
    type: 'enum',
    enum: StatusPageSubscriberStatus,
    default: StatusPageSubscriberStatus.PENDING,
  })
  status!: StatusPageSubscriberStatus;

  /**
   * Component ids this subscriber cares about. Null = every component, which
   * keeps working as components are added later.
   */
  @Column({ name: 'component_ids', type: 'uuid', array: true, nullable: true })
  componentIds!: string[] | null;

  @Index({ unique: true })
  @Column({ name: 'confirmation_token', type: 'varchar', length: 128 })
  confirmationToken!: string;

  @Index({ unique: true })
  @Column({ name: 'unsubscribe_token', type: 'varchar', length: 128 })
  unsubscribeToken!: string;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt!: Date | null;

  @Column({ name: 'unsubscribed_at', type: 'timestamptz', nullable: true })
  unsubscribedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
