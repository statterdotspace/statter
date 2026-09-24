import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { MonitorOrm } from './monitor.entity';
import { TagOrm } from './tag.entity';

/**
 * Join between a monitor and a tag. Explicit entity (rather than a bare
 * ManyToOne join table) so the link carries its own `created_at` and can be
 * indexed from both sides. Unique per (monitor, tag).
 */
@Entity('monitor_tags')
@Unique(['monitorId', 'tagId'])
export class MonitorTagOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'monitor_id', type: 'uuid' })
  monitorId!: string;

  @ManyToOne(() => MonitorOrm, (monitor) => monitor.tagLinks, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'monitor_id' })
  monitor!: MonitorOrm;

  @Index()
  @Column({ name: 'tag_id', type: 'uuid' })
  tagId!: string;

  @ManyToOne(() => TagOrm, (tag) => tag.monitorLinks, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tag_id' })
  tag!: TagOrm;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
