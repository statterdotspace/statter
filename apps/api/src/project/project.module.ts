import { Module } from '@nestjs/common';
import { ProjectService } from './project.service';
import { ProjectController } from './project.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { BodyProjectExistsGuard } from './guards/body-project-exists.guard';
import { ProjectExistsGuard } from './guards/project-exists.guard';
import { ProjectLimitGuard } from './guards/project-limit.guard';
import { ProjectWriteGuard } from './guards/project-write.guard';
import { QueryProjectExistsGuard } from './guards/query-project-exists.guard';

@Module({
  imports: [TypeOrmModule.forFeature([ProjectOrm]), WorkspaceModule],
  controllers: [ProjectController],
  providers: [
    ProjectService,
    ProjectExistsGuard,
    ProjectWriteGuard,
    ProjectLimitGuard,
    BodyProjectExistsGuard,
    QueryProjectExistsGuard,
  ],
  exports: [
    ProjectService,
    ProjectExistsGuard,
    ProjectWriteGuard,
    ProjectLimitGuard,
    BodyProjectExistsGuard,
    QueryProjectExistsGuard,
  ],
})
export class ProjectModule {}
