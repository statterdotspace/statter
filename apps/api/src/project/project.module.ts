import { Module } from '@nestjs/common';
import { ProjectService } from './project.service';
import { ProjectMemberService } from './project-member.service';
import { ProjectController } from './project.controller';
import { ProjectMemberController } from './project-member.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  MonitorOrm,
  ProjectMemberMonitorOrm,
  ProjectMemberOrm,
  ProjectOrm,
} from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { BodyProjectExistsGuard } from './guards/body-project-exists.guard';
import { OptionalBodyProjectExistsGuard } from './guards/optional-body-project-exists.guard';
import { ProjectExistsGuard } from './guards/project-exists.guard';
import { ProjectLimitGuard } from './guards/project-limit.guard';
import { ProjectWriteGuard } from './guards/project-write.guard';
import { QueryProjectExistsGuard } from './guards/query-project-exists.guard';
import { ProjectMemberExistsGuard } from './guards/project-member-exists.guard';
import { ProjectScopeGuard } from './guards/project-scope.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProjectOrm, ProjectMemberOrm, ProjectMemberMonitorOrm, MonitorOrm]),
    WorkspaceModule,
  ],
  controllers: [ProjectController, ProjectMemberController],
  providers: [
    ProjectService,
    ProjectMemberService,
    ProjectExistsGuard,
    ProjectWriteGuard,
    ProjectLimitGuard,
    BodyProjectExistsGuard,
    OptionalBodyProjectExistsGuard,
    QueryProjectExistsGuard,
    ProjectMemberExistsGuard,
    ProjectScopeGuard,
  ],
  exports: [
    ProjectService,
    ProjectMemberService,
    ProjectExistsGuard,
    ProjectWriteGuard,
    ProjectLimitGuard,
    BodyProjectExistsGuard,
    OptionalBodyProjectExistsGuard,
    QueryProjectExistsGuard,
    ProjectMemberExistsGuard,
    ProjectScopeGuard,
  ],
})
export class ProjectModule {}
