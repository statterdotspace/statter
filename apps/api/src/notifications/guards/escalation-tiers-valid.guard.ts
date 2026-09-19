import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EscalationTargetVariant } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { NotificationsService } from '../services/notifications.service';
import { OnCallScheduleService } from '../services/on-call-schedule.service';

interface TierInput {
  order?: number;
  targets?: { variant?: string; notificationId?: string; scheduleId?: string }[];
}

/**
 * A ladder is only useful if every rung reaches something real. Tier orders
 * must be unique (two "tier 2"s make the chain ambiguous) and each target must
 * name a destination or rotation that exists in this workspace.
 */
@Injectable()
export class EscalationTiersValidGuard implements CanActivate {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly onCallScheduleService: OnCallScheduleService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const tiers = request.body?.['tiers'] as TierInput[] | undefined;
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!tiers || !Array.isArray(tiers) || !workspaceId) return true;

    const orders = tiers.map((tier) => tier.order);
    if (new Set(orders).size !== orders.length) {
      throw new BadRequestException('Escalation tier orders must be unique');
    }

    for (const tier of tiers) {
      for (const target of tier.targets ?? []) {
        await this.assertTargetExists(target, workspaceId);
      }
    }

    return true;
  }

  private async assertTargetExists(
    target: { variant?: string; notificationId?: string; scheduleId?: string },
    workspaceId: string
  ): Promise<void> {
    if (target.variant === EscalationTargetVariant.NOTIFICATION && target.notificationId) {
      const notification = await this.notificationsService.findByIdAndWorkspaceId(
        target.notificationId,
        workspaceId
      );
      if (!notification) {
        throw new NotFoundException(
          `Escalation target notification ${target.notificationId} not found in workspace`
        );
      }
      return;
    }

    if (target.variant === EscalationTargetVariant.ON_CALL && target.scheduleId) {
      const schedule = await this.onCallScheduleService.findByIdAndWorkspaceId(
        target.scheduleId,
        workspaceId
      );
      if (!schedule) {
        throw new NotFoundException(
          `Escalation target schedule ${target.scheduleId} not found in workspace`
        );
      }
    }
  }
}
