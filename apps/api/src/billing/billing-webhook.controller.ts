import { Controller, Post, Req, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiExcludeController } from '@nestjs/swagger';
import { CloudOnly } from '../core/decorators/cloud-only.decorator';
import {
  EventEntity,
  EventName,
  SubscriptionCreatedNotification,
  SubscriptionNotification,
} from '@paddle/paddle-node-sdk';
import { SubscriptionStatus, WorkspacePlan } from '@statter/database';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WorkspaceService } from '../workspace/workspace.service';
import { BillingService } from './billing.service';
import {
  WORKSPACE_PLAN_CHANGED_EVENT,
  WorkspacePlanChangedEvent,
} from './events/workspace-plan-changed.event';
import { PaddleEvent } from './decorators/paddle-event.decorator';
import { PaddleWebhookSignatureGuard } from './guards/paddle-webhook-signature.guard';
import { PaddleWebhookWorkspaceGuard } from './guards/paddle-webhook-workspace.guard';
import { getPlanByPriceId } from './helpers/get-plan-by-price-id';
import { PLAN_LIMITS } from './constants/limits.constants';
import { RequestContext } from '../core/types/request-context.types';

// Inbound Paddle webhook (signature-verified). Not part of the consumer-facing
// API surface, so it is excluded from the OpenAPI document.
@ApiExcludeController()
@SkipThrottle()
@Controller('billing/webhook')
@UseGuards(PaddleWebhookSignatureGuard, PaddleWebhookWorkspaceGuard)
@CloudOnly()
export class BillingWebhookController {
  constructor(
    private readonly billingService: BillingService,
    private readonly workspaceService: WorkspaceService,
    private readonly eventEmitter: EventEmitter2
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

    // The subscription row (written above) is now the source of truth for the
    // plan; only the numeric ceilings are mirrored, into workspace_limits.
    if (plan) {
      const { maxMembers, maxMonitors } = PLAN_LIMITS[plan];
      await this.workspaceService.upsertLimits(workspaceId, {
        maxMembers,
        maxMonitors,
      });
      this.eventEmitter.emit(WORKSPACE_PLAN_CHANGED_EVENT, {
        workspaceId,
        plan,
      } satisfies WorkspacePlanChangedEvent);
    }
  }

  private async handleSubscriptionCanceled(workspaceId: string) {
    await this.billingService.upsertByWorkspaceId(workspaceId, {
      status: SubscriptionStatus.CANCELED,
      cancelAtPeriodEnd: false,
      plan: WorkspacePlan.FREE,
    });

    const { maxMembers, maxMonitors } = PLAN_LIMITS[WorkspacePlan.FREE];
    await this.workspaceService.upsertLimits(workspaceId, {
      maxMembers,
      maxMonitors,
    });
    this.eventEmitter.emit(WORKSPACE_PLAN_CHANGED_EVENT, {
      workspaceId,
      plan: WorkspacePlan.FREE,
    } satisfies WorkspacePlanChangedEvent);
  }
}
