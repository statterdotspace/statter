import { Module } from '@nestjs/common';
import { MonitorService } from './monitor.service';
import { MonitorController } from './monitor.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckOrm, MonitorOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { ProjectModule } from '../project/project.module';
import { MonitorConfigGuard } from './guards/monitor-config.guard';
import { MonitorExistsGuard } from './guards/monitor-exists.guard';
import { MonitorIntervalGuard } from './guards/monitor-interval.guard';
import { MonitorLimitGuard } from './guards/monitor-limit.guard';
import { MonitorScopeGuard } from './guards/monitor-scope.guard';
import { MonitorWriteGuard } from './guards/monitor-write.guard';

@Module({
  imports: [TypeOrmModule.forFeature([MonitorOrm, CheckOrm]), WorkspaceModule, ProjectModule],
  controllers: [MonitorController],
  providers: [
    MonitorService,
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorScopeGuard,
  ],
  exports: [
    MonitorService,
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorScopeGuard,
  ],
})
export class MonitorModule {}
