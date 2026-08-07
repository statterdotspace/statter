import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MaintenanceWindowOrm } from '@statter/database';
import { MonitorModule } from '../monitor/monitor.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { MaintenanceWindowController } from './maintenance-window.controller';
import { MaintenanceWindowService } from './maintenance-window.service';
import { MaintenanceWindowExistsGuard } from './guards/maintenance-window-exists.guard';
import { BodyMonitorExistsGuard } from './guards/body-monitor-exists.guard';

@Module({
  imports: [TypeOrmModule.forFeature([MaintenanceWindowOrm]), WorkspaceModule, MonitorModule],
  controllers: [MaintenanceWindowController],
  providers: [MaintenanceWindowService, MaintenanceWindowExistsGuard, BodyMonitorExistsGuard],
  exports: [MaintenanceWindowService],
})
export class MaintenanceWindowModule {}
