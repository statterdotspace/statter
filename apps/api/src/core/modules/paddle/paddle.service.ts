import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Environment, Paddle } from '@paddle/paddle-node-sdk';

@Injectable()
export class PaddleService {
  private readonly paddle: Paddle;
  private readonly webhookSecret: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.getOrThrow<string>('paddle.apiKey');
    const environment = this.configService.getOrThrow<'sandbox' | 'production'>(
      'paddle.environment'
    );
    this.webhookSecret = this.configService.getOrThrow<string>('paddle.webhookSecret');

    this.paddle = new Paddle(apiKey, {
      environment: environment === 'production' ? Environment.production : Environment.sandbox,
    });
  }

  unmarshalWebhook(rawBody: string, signature: string) {
    return this.paddle.webhooks.unmarshal(rawBody, this.webhookSecret, signature);
  }

  async createCustomerPortalSession(customerId: string, subscriptionIds: string[] = []) {
    return this.paddle.customerPortalSessions.create(customerId, subscriptionIds);
  }

  async cancelSubscriptionAtPeriodEnd(subscriptionId: string) {
    return this.paddle.subscriptions.cancel(subscriptionId, {
      effectiveFrom: 'next_billing_period',
    });
  }
}
