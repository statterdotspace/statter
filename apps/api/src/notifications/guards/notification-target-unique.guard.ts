import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { NotificationChannel } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { NotificationsService } from '../services/notifications.service';

/**
 * A workspace may hold several destinations per channel — the payments Slack
 * channel and the marketing one are different places routing rules aim at.
 * What it may not hold is the *same* destination twice, which would page one
 * person two times for one incident.
 */
@Injectable()
export class NotificationTargetUniqueGuard implements CanActivate {
  constructor(private readonly notificationsService: NotificationsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    const channel = request.body?.['channel'] as NotificationChannel | undefined;
    const config = request.body?.['config'] as Record<string, unknown> | undefined;

    if (!workspaceId || !channel || !config) return true;

    const existing = await this.notificationsService.findAllByWorkspaceId(workspaceId);
    const duplicate = existing.find(
      (notification) =>
        notification.channel === channel &&
        this.targetOf(notification.config) === this.targetOf(config)
    );

    if (duplicate) {
      throw new ConflictException(
        `This ${channel} destination is already configured for the workspace`
      );
    }

    return true;
  }

  /**
   * The field that identifies *where* a delivery lands, per channel. Comparing
   * whole configs would treat a re-issued Slack token as a new destination.
   */
  private targetOf(config: Record<string, unknown>): string {
    const identity =
      config['email'] ??
      config['chatId'] ??
      config['webhookUrl'] ??
      config['url'] ??
      config['to'] ??
      config['routingKey'] ??
      config['realmUrl'] ??
      config['apiKey'];

    if (typeof identity !== 'string') return JSON.stringify(config);

    // Mattermost, Rocket.Chat and Zulip can aim one webhook — or one bot — at
    // several rooms, so the room is part of where the delivery lands. No other
    // channel stores either field, so their identity is unchanged.
    const room = [config['channel'], config['topic']]
      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
      .map((part) => part.trim().toLowerCase())
      .join('/');

    const base = identity.trim().toLowerCase();

    return room ? `${base}#${room}` : base;
  }
}
