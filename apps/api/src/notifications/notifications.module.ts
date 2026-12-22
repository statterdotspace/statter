import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  EscalationPolicyOrm,
  NotificationOrm,
  NotificationRuleOrm,
  OnCallScheduleOrm,
  IntegrationTargetOrm,
} from '@statter/database';
import { MailerModule } from '../core/modules/mailer/mailer.module';
import { RedisModule } from '../core/modules/redis/redis.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { TagModule } from '../tag/tag.module';
import { MembersModule } from '../members/members.module';
import { UsersModule } from '../users/users.module';
import { IncidentModule } from '../incident/incident.module';
import { MaintenanceWindowModule } from '../maintenance-window/maintenance-window.module';
import { NotificationsService } from './services/notifications.service';
import { NotificationRuleService } from './services/notification-rule.service';
import { EscalationPolicyService } from './services/escalation-policy.service';
import { EscalationPlannerService } from './services/escalation-planner.service';
import { OnCallScheduleService } from './services/on-call-schedule.service';
import { IntegrationTargetService } from './services/integration-target.service';
import { NotificationsDispatcher } from './notifications.dispatcher';
import { EscalationRunner } from './escalation.runner';
import { NotificationsController } from './controllers/notifications.controller';
import { NotificationsInternalController } from './controllers/notifications-internal.controller';
import { NotificationRuleController } from './controllers/notification-rule.controller';
import { EscalationPolicyController } from './controllers/escalation-policy.controller';
import { OnCallScheduleController } from './controllers/on-call-schedule.controller';
import { IncidentNotificationListener } from './listeners/incident-notification.listener';
import { EmailNotificationProvider } from './providers/email.notification-provider';
import { TelegramNotificationProvider } from './providers/telegram.notification-provider';
import { SlackNotificationProvider } from './providers/slack.notification-provider';
import { DiscordNotificationProvider } from './providers/discord.notification-provider';
import { TeamsNotificationProvider } from './providers/teams.notification-provider';
import { GoogleChatNotificationProvider } from './providers/google-chat.notification-provider';
import { MattermostNotificationProvider } from './providers/mattermost.notification-provider';
import { RocketChatNotificationProvider } from './providers/rocketchat.notification-provider';
import { ZulipNotificationProvider } from './providers/zulip.notification-provider';
import { WebhookNotificationProvider } from './providers/webhook.notification-provider';
import { SmsNotificationProvider } from './providers/sms.notification-provider';
import { PagerDutyNotificationProvider } from './providers/pagerduty.notification-provider';
import { OpsgenieNotificationProvider } from './providers/opsgenie.notification-provider';
import { SplunkOnCallNotificationProvider } from './providers/splunk-oncall.notification-provider';
import { SquadcastNotificationProvider } from './providers/squadcast.notification-provider';
import { RootlyNotificationProvider } from './providers/rootly.notification-provider';
import { InternalApiKeyGuard } from './guards/internal-api-key.guard';
import { NotificationChannelPlanGuard } from './guards/notification-channel-plan.guard';
import { NotificationExistsGuard } from './guards/notification-exists.guard';
import { NotificationTargetUniqueGuard } from './guards/notification-target-unique.guard';
import { NotificationRuleExistsGuard } from './guards/notification-rule-exists.guard';
import { RuleTargetsExistGuard } from './guards/rule-targets-exist.guard';
import { RuleIntegrationTargetsExistGuard } from './guards/rule-integration-targets-exist.guard';
import { RuleRoutingShapeGuard } from './guards/rule-routing-shape.guard';
import { EscalationPolicyExistsGuard } from './guards/escalation-policy-exists.guard';
import { BodyEscalationPolicyExistsGuard } from './guards/body-escalation-policy-exists.guard';
import { EscalationTiersValidGuard } from './guards/escalation-tiers-valid.guard';
import { OnCallScheduleExistsGuard } from './guards/on-call-schedule-exists.guard';
import { ParticipantsAreMembersGuard } from './guards/participants-are-members.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      NotificationOrm,
      NotificationRuleOrm,
      EscalationPolicyOrm,
      OnCallScheduleOrm,
      IntegrationTargetOrm,
    ]),
    WorkspaceModule,
    TagModule,
    MembersModule,
    UsersModule,
    IncidentModule,
    MaintenanceWindowModule,
    MailerModule,
    RedisModule,
    HttpModule,
  ],
  controllers: [
    NotificationsController,
    NotificationsInternalController,
    NotificationRuleController,
    EscalationPolicyController,
    OnCallScheduleController,
  ],
  providers: [
    NotificationsService,
    NotificationRuleService,
    EscalationPolicyService,
    EscalationPlannerService,
    OnCallScheduleService,
    IntegrationTargetService,
    NotificationsDispatcher,
    EscalationRunner,
    IncidentNotificationListener,
    EmailNotificationProvider,
    TelegramNotificationProvider,
    SlackNotificationProvider,
    DiscordNotificationProvider,
    TeamsNotificationProvider,
    GoogleChatNotificationProvider,
    MattermostNotificationProvider,
    RocketChatNotificationProvider,
    ZulipNotificationProvider,
    WebhookNotificationProvider,
    SmsNotificationProvider,
    PagerDutyNotificationProvider,
    OpsgenieNotificationProvider,
    SplunkOnCallNotificationProvider,
    SquadcastNotificationProvider,
    RootlyNotificationProvider,
    InternalApiKeyGuard,
    NotificationChannelPlanGuard,
    NotificationExistsGuard,
    NotificationTargetUniqueGuard,
    NotificationRuleExistsGuard,
    RuleTargetsExistGuard,
    RuleIntegrationTargetsExistGuard,
    RuleRoutingShapeGuard,
    EscalationPolicyExistsGuard,
    BodyEscalationPolicyExistsGuard,
    EscalationTiersValidGuard,
    OnCallScheduleExistsGuard,
    ParticipantsAreMembersGuard,
  ],
  exports: [
    NotificationsService,
    NotificationRuleService,
    NotificationsDispatcher,
    EscalationPlannerService,
    IntegrationTargetService,
  ],
})
export class NotificationsModule {}
