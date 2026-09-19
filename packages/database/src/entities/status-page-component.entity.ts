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
import { StatusPageOrm } from './status-page.entity';
import { StatusPageGroupOrm } from './status-page-group.entity';
import { MonitorOrm } from './monitor.entity';

/**
 * One publicly-listed service. Usually backed by a monitor, whose checks and
 * incidents drive the component's status; a component without a monitor is
 * purely informational and is always reported as operational.
 */
@Entity('status_page_components')
@Index(['statusPageId', 'position'])
export class StatusPageComponentOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'status_page_id', type: 'uuid' })
  statusPageId!: string;

  @ManyToOne(() => StatusPageOrm, (page) => page.components, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'status_page_id' })
  statusPage!: StatusPageOrm;

  /** Null = rendered at the page's top level, outside any group. */
  @Index()
  @Column({ name: 'group_id', type: 'uuid', nullable: true })
  groupId!: string | null;

  @ManyToOne(() => StatusPageGroupOrm, (group) => group.components, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'group_id' })
  group?: StatusPageGroupOrm | null;

  @Index()
  @Column({ name: 'monitor_id', type: 'uuid', nullable: true })
  monitorId!: string | null;

  @ManyToOne(() => MonitorOrm, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'monitor_id' })
  monitor?: MonitorOrm | null;

  /** Public label — intentionally decoupled from the monitor's internal name. */
  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** Sort key within the group (or within the page when ungrouped). */
  @Column({ type: 'int', default: 0 })
  position!: number;

  @Column({ name: 'show_uptime', type: 'boolean', default: true })
  showUptime!: boolean;

  /** Hidden components keep collecting history but are not rendered publicly. */
  @Column({ name: 'is_visible', type: 'boolean', default: true })
  isVisible!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
