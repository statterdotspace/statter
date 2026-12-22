// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { IntegrationProvider } from '@statter/database';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../../core/types/request-context.types';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@Injectable()
export class IntegrationWebhookConnectionGuard implements CanActivate {
  constructor(private readonly connectionService: IntegrationConnectionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const provider = request.params?.['provider'];
    const connectionId = request.params?.['connectionId'];

    const isKnownProvider = Object.values(IntegrationProvider).includes(
      provider as IntegrationProvider
    );
    if (!isKnownProvider || typeof connectionId !== 'string' || !isUUID(connectionId)) {
      throw new NotFoundException();
    }

    const connection = await this.connectionService.findWithSecretsByIdAndProvider(
      connectionId,
      provider as IntegrationProvider
    );
    if (!connection) throw new NotFoundException();

    request.integrationConnection = connection;
    request.workspaceId = connection.workspaceId;
    return true;
  }
}
