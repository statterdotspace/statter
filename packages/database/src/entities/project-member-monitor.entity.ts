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
import { ProjectMemberOrm } from './project-member.entity';
import { MonitorOrm } from './monitor.entity';

@Entity('project_member_monitors')
@Unique(['projectMemberId', 'monitorId'])
export class ProjectMemberMonitorOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'project_member_id', type: 'uuid' })
  projectMemberId!: string;

  @ManyToOne(() => ProjectMemberOrm, (member) => member.monitorScopes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'project_member_id' })
  projectMember!: ProjectMemberOrm;

  @Index()
  @Column({ name: 'monitor_id', type: 'uuid' })
  monitorId!: string;

  @ManyToOne(() => MonitorOrm, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'monitor_id' })
  monitor!: MonitorOrm;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
