import { Controller, Get, NotFoundException, Post, UseGuards } from '@nestjs/common';
import { SubscriptionOrm, SubscriptionStatus, WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { toDto } from '@statter/utils';
import { PaddleService } from '../core/modules/paddle/paddle.service';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { BillingService } from './billing.service';
import { CurrentSubscription } from './decorators/current-subscription.decorator';
import { ActiveSubscriptionGuard } from './guards/active-subscription.guard';
import { SubscriptionExistsGuard } from './guards/subscription-exists.guard';
import { SubscriptionResponseDto } from './dto/response/subscription-response.dto';

@Auth()
@Controller('billing')
export class BillingController {
  constructor(
    private readonly billingService: BillingService,
    private readonly paddleService: PaddleService
  ) {}

  @Get('subscription')
  @UseGuards(
    WorkspaceHeaderGuard,
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    SubscriptionExistsGuard
  )
  getSubscription(@CurrentSubscription() subscription: SubscriptionOrm | null) {
    // The billing page shows the plan the workspace is subscribed to plus its
    // status (e.g. "Business · past due"), so this returns the subscription's
    // own plan rather than the entitlement-resolved one.
    return toDto(SubscriptionResponseDto, {
      plan: subscription?.plan ?? WorkspacePlan.FREE,
      status: subscription?.status ?? SubscriptionStatus.ACTIVE,
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
      hasPaymentMethod: !!subscription?.paddleCustomerId,
    });
  }

  @Post('portal-session')
  @UseGuards(
    WorkspaceHeaderGuard,
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    WorkspaceWriteGuard,
    SubscriptionExistsGuard
  )
  async createPortalSession(@CurrentSubscription() subscription: SubscriptionOrm | null) {
    if (!subscription?.paddleCustomerId) {
      throw new NotFoundException('No billing account found for this workspace');
    }

    const subscriptionIds = subscription.paddleSubscriptionId
      ? [subscription.paddleSubscriptionId]
      : [];

    const session = await this.paddleService.createCustomerPortalSession(
      subscription.paddleCustomerId,
      subscriptionIds
    );

    return { url: session.urls.general.overview };
  }

  @Post('cancel')
  @UseGuards(
    WorkspaceHeaderGuard,
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    WorkspaceWriteGuard,
    SubscriptionExistsGuard,
    ActiveSubscriptionGuard
  )
  async cancelSubscription(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentSubscription() subscription: SubscriptionOrm
  ) {
    await this.paddleService.cancelSubscriptionAtPeriodEnd(subscription.paddleSubscriptionId!);

    const updated = await this.billingService.upsertByWorkspaceId(workspace.id, {
      cancelAtPeriodEnd: true,
    });

    return toDto(SubscriptionResponseDto, {
      plan: updated?.plan ?? WorkspacePlan.FREE,
      status: updated?.status ?? SubscriptionStatus.ACTIVE,
      currentPeriodEnd: updated?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: updated?.cancelAtPeriodEnd ?? true,
      hasPaymentMethod: !!updated?.paddleCustomerId,
    });
  }
}
