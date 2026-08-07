import { Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  EventEntity,
  EventName,
  SubscriptionCreatedNotification,
  SubscriptionNotification,
} from '@paddle/paddle-node-sdk';
import { SubscriptionStatus, WorkspacePlan } from '@statter/database';
import { WorkspaceService } from '@/workspace/workspace.service';
import { BillingService } from './billing.service';
import { PaddleEvent } from './decorators/paddle-event.decorator';
import { PaddleWebhookSignatureGuard } from './guards/paddle-webhook-signature.guard';
import { PaddleWebhookWorkspaceGuard } from './guards/paddle-webhook-workspace.guard';
import { getPlanByPriceId } from '@/billing/helpers/get-plan-by-price-id';
import { PLAN_LIMITS } from '@/billing/constants/limits.constants';
import { RequestContext } from '@/core/types/request-context.types';

@Controller('billing/webhook')
@UseGuards(PaddleWebhookSignatureGuard, PaddleWebhookWorkspaceGuard)
export class BillingWebhookController {
  constructor(
    private readonly billingService: BillingService,
    private readonly workspaceService: WorkspaceService
  ) {}

  @Post()
  async handle(@PaddleEvent() event: EventEntity, @Req() request: RequestContext) {
    const workspaceId = request.workspaceId;
    if (!workspaceId) return { received: true };

    switch (event.eventType) {
      case EventName.SubscriptionCreated:
      case EventName.SubscriptionUpdated:
      case EventName.SubscriptionActivated:
      case EventName.SubscriptionTrialing:
      case EventName.SubscriptionPastDue:
      case EventName.SubscriptionPaused:
        await this.handleSubscriptionUpserted(workspaceId, event.data);
        break;
      case EventName.SubscriptionCanceled:
        await this.handleSubscriptionCanceled(workspaceId);
        break;
      default:
        break;
    }

    return { received: true };
  }

  private async handleSubscriptionUpserted(
    workspaceId: string,
    data: SubscriptionNotification | SubscriptionCreatedNotification
  ) {
    const priceId = data.items[0]?.price?.id ?? null;
    const plan = priceId ? getPlanByPriceId(priceId) : null;

    await this.billingService.upsertByWorkspaceId(workspaceId, {
      paddleCustomerId: data.customerId,
      paddleSubscriptionId: data.id,
      paddlePriceId: priceId,
      plan: plan ?? WorkspacePlan.FREE,
      status: data.status as SubscriptionStatus,
      currentPeriodEnd: data.currentBillingPeriod?.endsAt
        ? new Date(data.currentBillingPeriod.endsAt)
        : null,
      cancelAtPeriodEnd: data.scheduledChange?.action === 'cancel',
    });

    if (plan) {
      const { maxMembers, maxProjects, maxMonitors } = PLAN_LIMITS[plan];
      await this.workspaceService.update(workspaceId, {
        plan,
        maxMembers,
        maxProjects,
        maxMonitors,
      });
    }
  }

  private async handleSubscriptionCanceled(workspaceId: string) {
    await this.billingService.upsertByWorkspaceId(workspaceId, {
      status: SubscriptionStatus.CANCELED,
      cancelAtPeriodEnd: false,
      plan: WorkspacePlan.FREE,
    });

    const { maxMembers, maxProjects, maxMonitors } = PLAN_LIMITS[WorkspacePlan.FREE];
    await this.workspaceService.update(workspaceId, {
      plan: WorkspacePlan.FREE,
      maxMembers,
      maxProjects,
      maxMonitors,
    });
  }
}
