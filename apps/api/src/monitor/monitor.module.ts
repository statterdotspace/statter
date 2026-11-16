import { Module } from '@nestjs/common';
import { MonitorService } from './monitor.service';
import { MonitorRegionStateService } from './monitor-region-state.service';
import { MonitorController } from './monitor.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckOrm, MonitorOrm, MonitorRegionStateOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { TagModule } from '../tag/tag.module';
import { MonitorConfigGuard } from './guards/monitor-config.guard';
import { MonitorExistsGuard } from './guards/monitor-exists.guard';
import { MonitorHeartbeatPlanGuard } from './guards/monitor-heartbeat-plan.guard';
import { MonitorIntervalGuard } from './guards/monitor-interval.guard';
import { MonitorLimitGuard } from './guards/monitor-limit.guard';
import { MonitorParentGuard } from './guards/monitor-parent.guard';
import { MonitorRegionPlanGuard } from './guards/monitor-region-plan.guard';
import { MonitorWriteGuard } from './guards/monitor-write.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([MonitorOrm, CheckOrm, MonitorRegionStateOrm]),
    WorkspaceModule,
    TagModule,
  ],
  controllers: [MonitorController],
  providers: [
    MonitorService,
    MonitorRegionStateService,
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorParentGuard,
    MonitorHeartbeatPlanGuard,
    MonitorRegionPlanGuard,
  ],
  exports: [
    MonitorService,
    MonitorRegionStateService,
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorParentGuard,
    MonitorHeartbeatPlanGuard,
    MonitorRegionPlanGuard,
  ],
})
export class MonitorModule {}
