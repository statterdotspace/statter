import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { ProjectOrm } from './project.entity';
import { UserOrm } from './user.entity';
import { ProjectMemberMonitorOrm } from './project-member-monitor.entity';
import { ProjectMemberRole } from './enums';

@Entity('project_members')
@Unique(['projectId', 'userId'])
export class ProjectMemberOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'project_id', type: 'uuid' })
  projectId!: string;

  @ManyToOne(() => ProjectOrm, (project) => project.members, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'project_id' })
  project!: ProjectOrm;

  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserOrm, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: UserOrm;

  @Column({
    type: 'enum',
    enum: ProjectMemberRole,
    default: ProjectMemberRole.VIEWER,
  })
  role!: ProjectMemberRole;

  @OneToMany(() => ProjectMemberMonitorOrm, (scope) => scope.projectMember, {
    cascade: true,
  })
  monitorScopes!: ProjectMemberMonitorOrm[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
