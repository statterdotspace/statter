import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { limitMessage, requiresLicenseMessage } from '../../billing/helpers/entitlement-message';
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
      throw new ForbiddenException(
        requiresLicenseMessage('API access is available from the Business plan', 'API access')
      );
    }

    const count = await this.apiKeyService.countActiveByWorkspaceId(request.workspace.id);

    if (count >= maxKeys) {
      const noun = `active API key${maxKeys === 1 ? '' : 's'}`;
      throw new ForbiddenException(
        limitMessage(`Your current plan allows up to ${maxKeys} ${noun}`, noun, maxKeys)
      );
    }

    return true;
  }
}
