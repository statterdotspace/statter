import { Module } from '@nestjs/common';
import { CheckService } from './check.service';
import { CheckController } from './check.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckOrm, MonitorOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { TagModule } from '../tag/tag.module';
import { MonitorModule } from '../monitor/monitor.module';
import { CheckGateway } from './check.gateway';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard';
import { WsExceptionFilter } from '../core/filters/ws-exception.filter';
import { CheckResultListener } from './listeners/check-result.listener';
import { CheckInternalController } from './check-internal.controller';
import { CheckResultMonitorGuard } from './guards/check-result-monitor.guard';
import { InternalApiKeyGuard } from '../notifications/guards/internal-api-key.guard';
import { IncidentModule } from '../incident/incident.module';
import { MaintenanceWindowModule } from '../maintenance-window/maintenance-window.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([CheckOrm, MonitorOrm]),
    WorkspaceModule,
    TagModule,
    MonitorModule,
    UsersModule,
    IncidentModule,
    MaintenanceWindowModule,
    NotificationsModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('auth.jwtSecret'),
      }),
    }),
  ],
  controllers: [CheckController, CheckInternalController],
  providers: [
    CheckService,
    CheckResultMonitorGuard,
    InternalApiKeyGuard,
    WsJwtAuthGuard,
    WsExceptionFilter,
    CheckGateway,
    CheckResultListener,
  ],
  exports: [CheckService],
})
export class CheckModule {}
