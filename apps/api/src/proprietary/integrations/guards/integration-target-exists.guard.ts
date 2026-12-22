// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../../core/types/request-context.types';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';

@Injectable()
export class IntegrationTargetExistsGuard implements CanActivate {
  constructor(private readonly targetService: IntegrationTargetService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const targetId = request.params?.['targetId'];
    const connection = request.integrationConnection;

    if (!targetId || typeof targetId !== 'string' || !connection) return true;

    if (!isUUID(targetId)) throw new NotFoundException('Integration target not found');

    const target = await this.targetService.findByIdAndConnectionIdAndWorkspaceId(
      targetId,
      connection.id,
      connection.workspaceId
    );
    if (!target) throw new NotFoundException('Integration target not found');

    request.integrationTarget = target;
    return true;
  }
}
