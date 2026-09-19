import { ProjectMemberRole } from '@statter/database';
import { IsArray, IsEnum, IsOptional, IsUUID } from 'class-validator';

export class UpdateProjectMemberDto {
  @IsOptional()
  @IsEnum(ProjectMemberRole)
  role?: ProjectMemberRole;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  monitorIds?: string[];
}
