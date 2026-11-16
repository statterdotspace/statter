import { Module } from '@nestjs/common';
import { MonitorService } from './monitor.service';
import { MonitorController } from './monitor.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckOrm, MonitorOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { TagModule } from '../tag/tag.module';
import { MonitorConfigGuard } from './guards/monitor-config.guard';
import { MonitorExistsGuard } from './guards/monitor-exists.guard';
import { MonitorHeartbeatPlanGuard } from './guards/monitor-heartbeat-plan.guard';
import { MonitorIntervalGuard } from './guards/monitor-interval.guard';
import { MonitorLimitGuard } from './guards/monitor-limit.guard';
import { MonitorParentGuard } from './guards/monitor-parent.guard';
import { MonitorWriteGuard } from './guards/monitor-write.guard';

@Module({
  imports: [TypeOrmModule.forFeature([MonitorOrm, CheckOrm]), WorkspaceModule, TagModule],
  controllers: [MonitorController],
  providers: [
    MonitorService,
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorParentGuard,
    MonitorHeartbeatPlanGuard,
  ],
  exports: [
    MonitorService,
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorParentGuard,
    MonitorHeartbeatPlanGuard,
  ],
})
export class MonitorModule {}
