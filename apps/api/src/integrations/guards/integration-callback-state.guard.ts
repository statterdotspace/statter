import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestContext } from '../../core/types/request-context.types';
import { INTEGRATION_STATE_PURPOSE_KEY } from '../constants/integration-callback.constants';
import { IntegrationCallbackError } from '../lib/integration-callback-error';
import { IntegrationStatePurpose, InvalidStateError } from '../lib/integration-state';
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
      throw new IntegrationCallbackError('state_invalid', 400);
    }

    const purposes =
      this.reflector.get<IntegrationStatePurpose[]>(
        INTEGRATION_STATE_PURPOSE_KEY,
        context.getHandler()
      ) ?? [];

    let payload: Awaited<ReturnType<IntegrationStateService['consume']>>;
    try {
      payload = await this.stateService.consume(state);
    } catch (error) {
      if (error instanceof InvalidStateError) {
        throw new IntegrationCallbackError('state_invalid', 400);
      }
      throw error;
    }

    if (!purposes.includes(payload.purpose))
      throw new IntegrationCallbackError('state_invalid', 400);
    if (payload.userId !== request.user.id) throw new IntegrationCallbackError('forbidden', 403);

    request.integrationState = { purpose: payload.purpose, data: payload.data };
    request.workspaceId = payload.workspaceId;
    request.params['integrationId'] = payload.connectionId;
    return true;
  }
}
