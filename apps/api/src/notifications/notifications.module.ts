import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationOrm } from '@statter/database';
import { MailerModule } from '../core/modules/mailer/mailer.module';
import { RedisModule } from '../core/modules/redis/redis.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { MaintenanceWindowModule } from '../maintenance-window/maintenance-window.module';
import { NotificationsService } from './notifications.service';
import { NotificationsDispatcher } from './notifications.dispatcher';
import { NotificationsController } from './notifications.controller';
import { NotificationsInternalController } from './notifications-internal.controller';
import { MonitorDownListener } from './listeners/monitor-down.listener';
import { EmailNotificationProvider } from './providers/email.notification-provider';
import { TelegramNotificationProvider } from './providers/telegram.notification-provider';
import { SlackNotificationProvider } from './providers/slack.notification-provider';
import { InternalApiKeyGuard } from './guards/internal-api-key.guard';
import { NotificationExistsGuard } from './guards/notification-exists.guard';
import { NotificationChannelUniqueGuard } from './guards/notification-channel-unique.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationOrm]),
    WorkspaceModule,
    MaintenanceWindowModule,
    MailerModule,
    RedisModule,
    HttpModule,
  ],
  controllers: [NotificationsController, NotificationsInternalController],
  providers: [
    NotificationsService,
    NotificationsDispatcher,
    MonitorDownListener,
    EmailNotificationProvider,
    TelegramNotificationProvider,
    SlackNotificationProvider,
    InternalApiKeyGuard,
    NotificationExistsGuard,
    NotificationChannelUniqueGuard,
  ],
  exports: [NotificationsService, NotificationsDispatcher],
})
export class NotificationsModule {}
