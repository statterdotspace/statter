// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../../core/types/request-context.types';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@Injectable()
export class IntegrationConnectionExistsGuard implements CanActivate {
  constructor(private readonly connectionService: IntegrationConnectionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const integrationId = request.params?.['integrationId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!integrationId || typeof integrationId !== 'string' || !workspaceId) return true;

    if (!isUUID(integrationId)) throw new NotFoundException('Integration not found');

    const connection = await this.connectionService.findByIdAndWorkspaceId(
      integrationId,
      workspaceId
    );
    if (!connection) throw new NotFoundException('Integration not found');

    request.integrationConnection = connection;
    return true;
  }
}
