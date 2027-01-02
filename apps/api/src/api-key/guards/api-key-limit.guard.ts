import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { getApiKeyCapabilities } from '../../billing/helpers/get-api-key-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { ApiKeyService } from '../api-key.service';

@Injectable()
export class ApiKeyLimitGuard implements CanActivate {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const { maxKeys } = getApiKeyCapabilities(getWorkspacePlan(request.workspace));

    if (maxKeys === 0) {
      throw new ForbiddenException('API access is available from the Business plan');
    }

    const count = await this.apiKeyService.countActiveByWorkspaceId(request.workspace.id);

    if (count >= maxKeys) {
      throw new ForbiddenException(
        `Your current plan allows up to ${maxKeys} active API key${maxKeys === 1 ? '' : 's'}`
      );
    }

    return true;
  }
}
