// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../../core/types/request-context.types';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';

@Injectable()
export class BodyIntegrationTargetExistsGuard implements CanActivate {
  constructor(private readonly targetService: IntegrationTargetService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const targetId = request.body?.['targetId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (targetId === undefined || !workspaceId) return true;
    if (typeof targetId !== 'string' || !isUUID(targetId)) {
      throw new BadRequestException('targetId must be a UUID');
    }

    const target = await this.targetService.findByIdAndWorkspaceId(targetId, workspaceId);
    if (!target || !target.enabled) {
      throw new NotFoundException('Integration target not found');
    }

    request.integrationTarget = target;
    return true;
  }
}
