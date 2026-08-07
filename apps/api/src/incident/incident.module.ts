import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IncidentOrm, MonitorOrm } from '@statter/database';
import { IncidentService } from './incident.service';
import { IncidentController } from './incident.controller';
import { MonitorIncidentController } from './monitor-incident.controller';
import { IncidentExistsGuard } from './guards/incident-exists.guard';
import { WorkspaceModule } from '../workspace/workspace.module';
import { MonitorModule } from '../monitor/monitor.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([IncidentOrm, MonitorOrm]),
    WorkspaceModule,
    MonitorModule,
  ],
  controllers: [IncidentController, MonitorIncidentController],
  providers: [IncidentService, IncidentExistsGuard],
  exports: [IncidentService],
})
export class IncidentModule {}
