import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SslSnapshotOrm } from '@statter/database';
import { IncidentModule } from '../incident/incident.module';
import { MonitorModule } from '../monitor/monitor.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { TagModule } from '../tag/tag.module';
import { SslController } from './ssl.controller';
import { SslSnapshotService } from './ssl-snapshot.service';
import { SslSnapshotExistsGuard } from './guards/ssl-snapshot-exists.guard';
import { SslInspectionListener } from './listeners/ssl-inspection.listener';

@Module({
  imports: [
    TypeOrmModule.forFeature([SslSnapshotOrm]),
    WorkspaceModule,
    TagModule,
    MonitorModule,
    IncidentModule,
    NotificationsModule,
  ],
  controllers: [SslController],
  providers: [SslSnapshotService, SslSnapshotExistsGuard, SslInspectionListener],
  exports: [SslSnapshotService],
})
export class SslModule {}
