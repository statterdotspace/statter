// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { IntegrationConnectionStatus } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

@Injectable()
export class IntegrationConnectionSetUpGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const connection = request.integrationConnection;
    if (!request.user || !connection) return true;

    if (connection.status === IntegrationConnectionStatus.PENDING_SETUP) {
      throw new ConflictException('Finish setting this connection up first');
    }

    return true;
  }
}
