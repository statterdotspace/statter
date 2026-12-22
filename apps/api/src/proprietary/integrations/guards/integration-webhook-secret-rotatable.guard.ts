// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { IntegrationAuthVariant } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

@Injectable()
export class IntegrationWebhookSecretRotatableGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const connection = request.integrationConnection;
    if (!request.user || !connection) return true;

    if (connection.settings?.authVariant !== IntegrationAuthVariant.OAUTH_APP) {
      throw new BadRequestException('The webhook secret of this connection is managed by its app');
    }

    return true;
  }
}
