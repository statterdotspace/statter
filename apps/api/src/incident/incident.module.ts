import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IncidentEventOrm, IncidentOrm, MonitorOrm } from '@statter/database';
import { IncidentService } from './incident.service';
import { IncidentEventService } from './incident-event.service';
import { IncidentController } from './incident.controller';
import { IncidentActionController } from './incident-action.controller';
import { MonitorIncidentController } from './monitor-incident.controller';
import { IncidentExistsGuard } from './guards/incident-exists.guard';
import { WorkspaceIncidentExistsGuard } from './guards/workspace-incident-exists.guard';
import { IncidentOpenGuard } from './guards/incident-open.guard';
import { IncidentNotAcknowledgedGuard } from './guards/incident-not-acknowledged.guard';
import { AssigneeIsMemberGuard } from './guards/assignee-is-member.guard';
import { WorkspaceModule } from '../workspace/workspace.module';
import { MonitorModule } from '../monitor/monitor.module';
import { MembersModule } from '../members/members.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([IncidentOrm, IncidentEventOrm, MonitorOrm]),
    WorkspaceModule,
    MonitorModule,
    MembersModule,
  ],
  controllers: [IncidentController, IncidentActionController, MonitorIncidentController],
  providers: [
    IncidentService,
    IncidentEventService,
    IncidentExistsGuard,
    WorkspaceIncidentExistsGuard,
    IncidentOpenGuard,
    IncidentNotAcknowledgedGuard,
    AssigneeIsMemberGuard,
  ],
  exports: [IncidentService, IncidentEventService],
})
export class IncidentModule {}
