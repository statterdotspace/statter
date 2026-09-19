import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  MAINTENANCE_WINDOW_SCHEDULED_EVENT,
  MaintenanceWindowScheduledEvent,
} from '../../maintenance-window/events/maintenance-window-scheduled.event';
import { StatusPageNotifierService } from '../services/status-page-notifier.service';
import { StatusPageService } from '../services/status-page.service';

/**
 * Announces newly scheduled maintenance to the subscribers of every published
 * status page in the workspace — announcing in advance is the point of a
 * planned window.
 */
@Injectable()
export class StatusPageMaintenanceListener {
  private readonly logger = new Logger(StatusPageMaintenanceListener.name);

  constructor(
    private readonly statusPageService: StatusPageService,
    private readonly notifier: StatusPageNotifierService
  ) {}

  @OnEvent(MAINTENANCE_WINDOW_SCHEDULED_EVENT)
  async handleScheduled(event: MaintenanceWindowScheduledEvent): Promise<void> {
    if (!event.window.publishToStatusPages) return;

    const pages = (await this.statusPageService.findAllByWorkspaceId(event.workspaceId)).filter(
      (page) => page.isPublished && page.subscriptionsEnabled
    );

    if (!pages.length) return;

    await Promise.allSettled(
      pages.map((page) => this.notifier.notifyMaintenanceScheduled(page, event.window))
    );

    this.logger.log(
      `Announced maintenance window=${event.window.id} on ${pages.length} status page(s)`
    );
  }
}
