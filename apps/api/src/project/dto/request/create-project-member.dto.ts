import { ProjectMemberRole } from '@statter/database';
import { IsArray, IsEnum, IsOptional, IsUUID } from 'class-validator';

export class CreateProjectMemberDto {
  /** Workspace user to add to this project. */
  @IsUUID('4')
  userId!: string;

  @IsOptional()
  @IsEnum(ProjectMemberRole)
  role?: ProjectMemberRole;

  /**
   * Monitors this member may access within the project. Omit or pass an empty
   * array to grant access to every monitor in the project.
   */
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  monitorIds?: string[];
}
