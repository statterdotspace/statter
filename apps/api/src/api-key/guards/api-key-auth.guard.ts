import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { extractApiKeyToken, hashApiKeyToken } from '../helpers/api-key-token';
import { ApiKeyService } from '../api-key.service';

/** How stale `lastUsedAt` may get before a request pays for a write. */
const LAST_USED_THROTTLE_MS = 60_000;

/**
 * Authenticates a request with a workspace API key and resolves the key's
 * workspace onto the request, so handlers behave as they do on cookie-
 * authenticated routes. Unlike the dashboard guards this one throws on a
 * missing credential: a route reaches it only because it opted in via
 * `@ApiKeyAuth()`, where an anonymous caller is always an error.
 */
@Injectable()
export class ApiKeyAuthGuard implements CanActivate {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const token = extractApiKeyToken(request.headers as Record<string, unknown>);
    if (!token) {
      throw new UnauthorizedException('API key is required');
    }

    const apiKey = await this.apiKeyService.findByTokenHash(hashApiKeyToken(token));
    if (!apiKey || !apiKey.workspace) {
      throw new UnauthorizedException('Invalid API key');
    }

    if (apiKey.revokedAt) {
      throw new UnauthorizedException('This API key has been revoked');
    }

    if (apiKey.expiresAt && apiKey.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('This API key has expired');
    }

    request.apiKey = apiKey;
    request.workspace = apiKey.workspace;
    request.workspaceId = apiKey.workspaceId;

    const isStale =
      !apiKey.lastUsedAt || Date.now() - apiKey.lastUsedAt.getTime() > LAST_USED_THROTTLE_MS;

    if (isStale) {
      void this.apiKeyService.touchLastUsedAt(apiKey.id, new Date()).catch(() => undefined);
    }

    return true;
  }
}
