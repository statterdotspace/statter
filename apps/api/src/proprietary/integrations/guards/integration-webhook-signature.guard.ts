// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  RawBodyRequest,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { openSecretWithKeyring, parseKeyring } from '@statter/utils';
import { RequestContext } from '../../../core/types/request-context.types';
import { IssueTrackerRegistry } from '../issue-tracker.registry';

@Injectable()
export class IntegrationWebhookSignatureGuard implements CanActivate {
  private readonly logger = new Logger(IntegrationWebhookSignatureGuard.name);

  constructor(
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RawBodyRequest<RequestContext>>();
    const connection = request.integrationConnection;
    const provider = connection ? this.registry.get(connection.provider) : null;

    if (!connection || !provider || !request.rawBody) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    let secret: string;
    try {
      secret = openSecretWithKeyring(
        connection.webhookSecret,
        parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
      );
    } catch {
      this.logger.error(`Could not open the webhook secret of connection=${connection.id}`);
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const isValid = provider.webhook.verify(
      {
        headers: request.headers,
        query: request.query as Record<string, unknown>,
        rawBody: request.rawBody,
        body: request.body,
      },
      secret
    );
    if (!isValid) throw new UnauthorizedException('Invalid webhook signature');

    return true;
  }
}
