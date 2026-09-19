import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { StatusPageOrm } from './status-page.entity';
import { StatusPageComponentOrm } from './status-page-component.entity';

/** A named, orderable bucket of components (e.g. "API", "Dashboard"). */
@Entity('status_page_groups')
@Index(['statusPageId', 'position'])
export class StatusPageGroupOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'status_page_id', type: 'uuid' })
  statusPageId!: string;

  @ManyToOne(() => StatusPageOrm, (page) => page.groups, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'status_page_id' })
  statusPage!: StatusPageOrm;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** Sort key within the page; gaps are allowed, ties broken by createdAt. */
  @Column({ type: 'int', default: 0 })
  position!: number;

  @Column({ name: 'collapsed_by_default', type: 'boolean', default: false })
  collapsedByDefault!: boolean;

  @OneToMany(() => StatusPageComponentOrm, (component) => component.group)
  components!: StatusPageComponentOrm[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
