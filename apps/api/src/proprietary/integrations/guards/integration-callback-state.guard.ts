// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestContext } from '../../../core/types/request-context.types';
import { INTEGRATION_STATE_PURPOSE_KEY } from '../constants/integration-callback.constants';
import { IntegrationCallbackErrorCode } from '../lib/integration-callback-error-code';
import { IntegrationStatePurpose } from '../lib/integration-state';
import { IntegrationStateService } from '../services/integration-state.service';

@Injectable()
export class IntegrationCallbackStateGuard implements CanActivate {
  constructor(
    private readonly stateService: IntegrationStateService,
    private readonly reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const state = request.query?.['state'];
    if (typeof state !== 'string' || !state) {
      throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 400);
    }

    const purposes =
      this.reflector.get<IntegrationStatePurpose[]>(
        INTEGRATION_STATE_PURPOSE_KEY,
        context.getHandler()
      ) ?? [];

    const payload = await this.stateService.consume(state);
    if (!payload) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 400);

    if (!purposes.includes(payload.purpose))
      throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 400);
    if (payload.userId !== request.user.id)
      throw new HttpException(IntegrationCallbackErrorCode.FORBIDDEN, 403);

    request.integrationState = { purpose: payload.purpose, data: payload.data };
    request.workspaceId = payload.workspaceId;
    request.params['integrationId'] = payload.connectionId;
    return true;
  }
}
