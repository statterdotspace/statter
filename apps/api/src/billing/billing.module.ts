import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { BillingController } from './billing.controller';
import { BillingWebhookController } from './billing-webhook.controller';
import { BillingService } from './billing.service';
import { SubscriptionExistsGuard } from './guards/subscription-exists.guard';
import { ActiveSubscriptionGuard } from './guards/active-subscription.guard';
import { PaddleWebhookSignatureGuard } from './guards/paddle-webhook-signature.guard';
import { PaddleWebhookWorkspaceGuard } from './guards/paddle-webhook-workspace.guard';

@Module({
  imports: [TypeOrmModule.forFeature([SubscriptionOrm]), WorkspaceModule],
  controllers: [BillingController, BillingWebhookController],
  providers: [
    BillingService,
    SubscriptionExistsGuard,
    ActiveSubscriptionGuard,
    PaddleWebhookSignatureGuard,
    PaddleWebhookWorkspaceGuard,
  ],
})
export class BillingModule {}
