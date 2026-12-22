// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  BadRequestException,
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { IntegrationAuthVariant, IntegrationConnectionStatus } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

@Injectable()
export class IntegrationConnectionOauthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const connection = request.integrationConnection;
    if (!request.user || !connection) return true;

    if (connection.settings?.authVariant !== IntegrationAuthVariant.OAUTH_APP) {
      throw new BadRequestException('This connection is not an OAuth application');
    }
    if (
      connection.status !== IntegrationConnectionStatus.ACTIVE &&
      connection.status !== IntegrationConnectionStatus.NEEDS_REAUTH &&
      connection.status !== IntegrationConnectionStatus.PENDING_SETUP
    ) {
      throw new ConflictException('This connection cannot be reauthorized right now');
    }

    return true;
  }
}
