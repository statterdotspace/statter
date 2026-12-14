import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config/dist';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { serverConfig } from '@statter/config';
import { isCloud, isSelfHosted } from '@statter/utils';
import { AppController } from './app.controller';
import { DatabaseModule } from '@statter/database';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { WorkspaceModule } from './workspace/workspace.module';
import { TagModule } from './tag/tag.module';
import { MonitorModule } from './monitor/monitor.module';
import { CheckModule } from './check/check.module';
import { StorageModule } from './core/modules/storage/storage.module';
import { RedisModule } from './core/modules/redis/redis.module';
import { RedisService } from './core/modules/redis/redis.service';
import { RedisThrottlerStorage } from './core/modules/throttler/redis-throttler.storage';
import { DEFAULT_THROTTLE } from './core/modules/throttler/throttler.constants';
import { MailerModule } from './core/modules/mailer/mailer.module';
import { InvitationsModule } from './invitations/invitations.module';
import { MembersModule } from './members/members.module';
import { PreferencesModule } from './preferences/preferences.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PaddleModule } from './core/modules/paddle/paddle.module';
import { BillingModule } from './billing/billing.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { MaintenanceWindowModule } from './maintenance-window/maintenance-window.module';
import { IncidentModule } from './incident/incident.module';
import { StatusPageModule } from './status-page/status-page.module';
import { SslModule } from './ssl/ssl.module';
import { ApiKeyModule } from './api-key/api-key.module';
import { HeartbeatModule } from './heartbeat/heartbeat.module';
import { AuditLogModule } from './audit-log/audit-log.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { InstanceModule } from './instance/instance.module';
import { LicenseModule } from './license/license.module';
import { ENTERPRISE_MODULES } from './proprietary';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: serverConfig }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    DatabaseModule,
    RedisModule,
    ThrottlerModule.forRootAsync({
      inject: [RedisService],
      useFactory: (redisService: RedisService) => ({
        throttlers: [{ name: 'default', ...DEFAULT_THROTTLE }],
        storage: new RedisThrottlerStorage(redisService),
      }),
    }),
    MailerModule,
    StorageModule,
    UsersModule,
    AuthModule,
    WorkspaceModule,
    InvitationsModule,
    TagModule,
    MonitorModule,
    CheckModule,
    MembersModule,
    PreferencesModule,
    NotificationsModule,
    ...(isCloud() ? [PaddleModule, BillingModule] : []),
    AnalyticsModule,
    MaintenanceWindowModule,
    IncidentModule,
    StatusPageModule,
    SslModule,
    ApiKeyModule,
    HeartbeatModule,
    AuditLogModule,
    IntegrationsModule,
    InstanceModule,
    ...(isSelfHosted() ? [LicenseModule] : []),
    ...ENTERPRISE_MODULES,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
