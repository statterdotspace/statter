import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { StatusPageSubscriberChannel } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { getEffectivePlan } from '../../billing/helpers/get-effective-plan';
import { StatusPageCapabilities } from '../../billing/types';
import { WorkspaceService } from '../../workspace/workspace.service';

const CAPABILITY_BY_CHANNEL: Record<StatusPageSubscriberChannel, keyof StatusPageCapabilities> = {
  [StatusPageSubscriberChannel.EMAIL]: 'emailSubscribers',
  [StatusPageSubscriberChannel.SLACK]: 'slackSubscribers',
  [StatusPageSubscriberChannel.TELEGRAM]: 'telegramSubscribers',
};

/**
 * Rejects a subscription over a channel the page's plan does not include. The
 * channel comes from the request body, so — unlike the static capability guard —
 * the entitlement is resolved per request. Gates on the owning workspace's plan
 * and hides the reason behind a 404, like the other public capability checks.
 */
@Injectable()
export class StatusPageSubscriberChannelAllowedGuard implements CanActivate {
  constructor(private readonly workspaceService: WorkspaceService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.statusPage) return true;

    const channel = (request.body as { channel?: StatusPageSubscriberChannel }).channel;
    const capability = channel ? CAPABILITY_BY_CHANNEL[channel] : undefined;
    if (!capability) return true; // unknown channel — the DTO's @IsEnum rejects it

    const workspace = await this.workspaceService.findById(request.statusPage.workspaceId);
    const capabilities = getStatusPageCapabilities(getEffectivePlan(workspace?.subscription));

    if (!capabilities[capability]) {
      throw new NotFoundException(`${channel} subscriptions is not available for this status page`);
    }

    return true;
  }
}
