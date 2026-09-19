import { ProjectMemberRole } from '@statter/database';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
export class ProjectMemberUserDto {
  @Expose()
  id!: string;

  @Expose()
  email!: string;

  @Expose()
  username!: string;

  @Expose()
  firstName!: string;

  @Expose()
  lastName!: string | null;

  @Expose()
  avatarUrl!: string | null;
}

@Exclude()
export class ProjectMemberResponseDto {
  @Expose()
  id!: string;

  @Expose()
  projectId!: string;

  @Expose()
  userId!: string;

  @Expose()
  role!: ProjectMemberRole;

  /** Monitors the member is scoped to. Empty array = access to all monitors. */
  @Expose()
  monitorIds!: string[];

  @Expose()
  @Type(() => ProjectMemberUserDto)
  user?: ProjectMemberUserDto;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
