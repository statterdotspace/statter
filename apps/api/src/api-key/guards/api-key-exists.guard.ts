import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { ApiKeyService } from '../api-key.service';

@Injectable()
export class ApiKeyExistsGuard implements CanActivate {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const apiKeyId = request.params?.['apiKeyId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!apiKeyId || typeof apiKeyId !== 'string' || !workspaceId) return true;

    const apiKey = await this.apiKeyService.findByIdAndWorkspaceId(apiKeyId, workspaceId);

    if (!apiKey) throw new NotFoundException('API key not found');

    request.apiKey = apiKey;
    return true;
  }
}
