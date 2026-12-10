import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../core/types/request-context.types';

import { IntegrationTargetService } from '../../integrations/services/integration-target.service';
import { MAX_INTEGRATION_TARGETS_PER_RULE } from '../constants/notification-rule.constants';

@Injectable()
export class RuleIntegrationTargetsExistGuard implements CanActivate {
  constructor(private readonly integrationTargetService: IntegrationTargetService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const targetIds = request.body?.['integrationTargetIds'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (targetIds === undefined || !workspaceId) return true;
    if (!Array.isArray(targetIds)) {
      throw new BadRequestException('integrationTargetIds must be an array');
    }
    if (targetIds.length === 0) return true;
    if (targetIds.length > MAX_INTEGRATION_TARGETS_PER_RULE) {
      throw new BadRequestException(
        `A rule can file into at most ${MAX_INTEGRATION_TARGETS_PER_RULE} issue tracker targets`
      );
    }
    if (!targetIds.every((id) => typeof id === 'string' && isUUID(id))) {
      throw new BadRequestException('integrationTargetIds must be UUIDs');
    }

    const unique = [...new Set(targetIds as string[])];
    const found = await this.integrationTargetService.findByIdsAndWorkspaceId(unique, workspaceId);

    if (found.length !== unique.length) {
      throw new NotFoundException(
        'One or more issue tracker targets do not exist in this workspace'
      );
    }

    return true;
  }
}
