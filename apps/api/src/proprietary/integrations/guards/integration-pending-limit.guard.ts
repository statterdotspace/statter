// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../../core/types/request-context.types';
import {
  MAX_PENDING_SETUPS_PER_WORKSPACE,
  PENDING_LIMIT_MESSAGE,
} from '../constants/integration-callback.constants';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@Injectable()
export class IntegrationPendingLimitGuard implements CanActivate {
  constructor(private readonly connectionService: IntegrationConnectionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const pending = await this.connectionService.countPendingByWorkspaceId(request.workspace.id);
    if (pending >= MAX_PENDING_SETUPS_PER_WORKSPACE) {
      throw new ForbiddenException(PENDING_LIMIT_MESSAGE);
    }

    return true;
  }
}
