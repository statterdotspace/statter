import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { BillingController } from './billing.controller';
import { BillingWebhookController } from './billing-webhook.controller';
import { BillingService } from './billing.service';

@Module({
  imports: [TypeOrmModule.forFeature([SubscriptionOrm]), WorkspaceModule],
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService],
})
export class BillingModule {}
