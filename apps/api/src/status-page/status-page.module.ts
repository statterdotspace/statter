import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  StatusPageComponentOrm,
  StatusPageGroupOrm,
  StatusPageIncidentOrm,
  StatusPageIncidentUpdateOrm,
  StatusPageOrm,
  StatusPageSubscriberOrm,
} from '@statter/database';
import { IncidentModule } from '../incident/incident.module';
import { MailerModule } from '../core/modules/mailer/mailer.module';
import { MaintenanceWindowModule } from '../maintenance-window/maintenance-window.module';
import { MonitorModule } from '../monitor/monitor.module';
import { StorageModule } from '../core/modules/storage/storage.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { PublicStatusPageController } from './public-status-page.controller';
import { StatusPageComponentController } from './status-page-component.controller';
import { StatusPageComponentService } from './services/status-page-component.service';
import { StatusPageController } from './status-page.controller';
import { StatusPageIncidentController } from './status-page-incident.controller';
import { StatusPageIncidentService } from './services/status-page-incident.service';
import { StatusPageInternalController } from './status-page-internal.controller';
import { StatusPageService } from './services/status-page.service';
import { StatusPageSubscriberController } from './status-page-subscriber.controller';
import { StatusPageSubscriberService } from './services/status-page-subscriber.service';
import { StatusPageDomainService } from './services/status-page-domain.service';
import { StatusPageNotifierService } from './services/status-page-notifier.service';
import { StatusPageSnapshotService } from './services/status-page-snapshot.service';
import { StatusPageMaintenanceListener } from './listeners/status-page-maintenance.listener';
import { StatusPagePlanListener } from './listeners/status-page-plan.listener';
import { BodyComponentsBelongToPageGuard } from './guards/body-components-belong-to-page.guard';
import { BodyMonitorBelongsToWorkspaceGuard } from './guards/body-monitor-belongs-to-workspace.guard';
import { BodyStatusPageGroupBelongsToPageGuard } from './guards/body-status-page-group-belongs-to-page.guard';
import { PublicStatusPageCapabilityGuard } from './guards/public-status-page-capability.guard';
import { PublicStatusPageExistsGuard } from './guards/public-status-page-exists.guard';
import { ReorderGroupsBelongToPageGuard } from './guards/reorder-groups-belong-to-page.guard';
import { StatusPageAccessGuard } from './guards/status-page-access.guard';
import { StatusPageAccessSettingsGuard } from './guards/status-page-access-settings.guard';
import { StatusPageCapabilityGuard } from './guards/status-page-capability.guard';
import { StatusPageComponentExistsGuard } from './guards/status-page-component-exists.guard';
import { StatusPageDomainAvailableGuard } from './guards/status-page-domain-available.guard';
import { StatusPageExistsGuard } from './guards/status-page-exists.guard';
import { StatusPageFeaturesGuard } from './guards/status-page-features.guard';
import { StatusPageGroupExistsGuard } from './guards/status-page-group-exists.guard';
import { StatusPageHasCustomDomainGuard } from './guards/status-page-has-custom-domain.guard';
import { StatusPageIncidentExistsGuard } from './guards/status-page-incident-exists.guard';
import { StatusPageLimitGuard } from './guards/status-page-limit.guard';
import { StatusPageSlugAvailableGuard } from './guards/status-page-slug-available.guard';
import { StatusPageSubscriberChannelAllowedGuard } from './guards/status-page-subscriber-channel-allowed.guard';
import { StatusPageSubscriptionsEnabledGuard } from './guards/status-page-subscriptions-enabled.guard';
import { InternalApiKeyGuard } from '../notifications/guards/internal-api-key.guard';
import { StatusPageValidDomainGuard } from './guards/status-page-valid-domain';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StatusPageOrm,
      StatusPageGroupOrm,
      StatusPageComponentOrm,
      StatusPageIncidentOrm,
      StatusPageIncidentUpdateOrm,
      StatusPageSubscriberOrm,
    ]),
    WorkspaceModule,
    MonitorModule,
    IncidentModule,
    MaintenanceWindowModule,
    StorageModule,
    MailerModule,
    HttpModule,
  ],
  controllers: [
    StatusPageController,
    StatusPageComponentController,
    StatusPageIncidentController,
    StatusPageSubscriberController,
    StatusPageInternalController,
    PublicStatusPageController,
  ],
  providers: [
    StatusPageService,
    StatusPageComponentService,
    StatusPageIncidentService,
    StatusPageSubscriberService,
    StatusPageSnapshotService,
    StatusPageDomainService,
    StatusPageNotifierService,
    StatusPagePlanListener,
    StatusPageMaintenanceListener,
    StatusPageExistsGuard,
    StatusPageLimitGuard,
    StatusPageFeaturesGuard,
    StatusPageSlugAvailableGuard,
    StatusPageDomainAvailableGuard,
    StatusPageGroupExistsGuard,
    StatusPageComponentExistsGuard,
    StatusPageIncidentExistsGuard,
    BodyMonitorBelongsToWorkspaceGuard,
    BodyStatusPageGroupBelongsToPageGuard,
    BodyComponentsBelongToPageGuard,
    ReorderGroupsBelongToPageGuard,
    StatusPageAccessSettingsGuard,
    StatusPageCapabilityGuard,
    StatusPageHasCustomDomainGuard,
    StatusPageSubscriptionsEnabledGuard,
    StatusPageSubscriberChannelAllowedGuard,
    PublicStatusPageExistsGuard,
    PublicStatusPageCapabilityGuard,
    StatusPageAccessGuard,
    InternalApiKeyGuard,
    StatusPageValidDomainGuard,
  ],
  exports: [StatusPageService, StatusPageSnapshotService],
})
export class StatusPageModule {}
