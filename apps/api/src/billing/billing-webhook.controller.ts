import { Controller, Headers, Logger, Post, Req, UnauthorizedException } from '@nestjs/common';
import { RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import {
  EventName,
  SubscriptionCreatedNotification,
  SubscriptionNotification,
} from '@paddle/paddle-node-sdk';
import { SubscriptionStatus, WorkspacePlan } from '@statter/database';
import { PaddleService } from '@/core/modules/paddle/paddle.service';
import { WorkspaceService } from '@/workspace/workspace.service';
import { BillingService } from './billing.service';
import { getPlanByPriceId } from '@/billing/helpers/get-plan-by-price-id';
import { PLAN_LIMITS } from '@/billing/constants/limits.constants';

@Controller('billing/webhook')
export class BillingWebhookController {
  private readonly logger = new Logger(BillingWebhookController.name);

  constructor(
    private readonly paddleService: PaddleService,
    private readonly billingService: BillingService,
    private readonly workspaceService: WorkspaceService,
    private readonly configService: ConfigService
  ) {}

  @Post()
  async handle(
    @Req() req: RawBodyRequest<Request>,
    @Headers('paddle-signature') signature: string
  ) {
    if (!req.rawBody || !signature) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    let event;
    try {
      event = await this.paddleService.unmarshalWebhook(req.rawBody.toString(), signature);
    } catch {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    switch (event.eventType) {
      case EventName.SubscriptionCreated:
      case EventName.SubscriptionUpdated:
      case EventName.SubscriptionActivated:
      case EventName.SubscriptionTrialing:
      case EventName.SubscriptionPastDue:
      case EventName.SubscriptionPaused:
        await this.handleSubscriptionUpserted(event.data);
        break;
      case EventName.SubscriptionCanceled:
        await this.handleSubscriptionCanceled(event.data);
        break;
      default:
        break;
    }

    return { received: true };
  }

  private async handleSubscriptionUpserted(
    data: SubscriptionNotification | SubscriptionCreatedNotification
  ) {
    const workspaceId = data.customData?.['workspaceId'] as string | undefined;
    if (!workspaceId) {
      this.logger.warn(`Paddle subscription ${data.id} has no workspaceId in customData`);
      return;
    }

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

  private async handleSubscriptionCanceled(data: SubscriptionNotification) {
    const workspaceId = data.customData?.['workspaceId'] as string | undefined;
    if (!workspaceId) {
      this.logger.warn(`Paddle subscription ${data.id} has no workspaceId in customData`);
      return;
    }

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
