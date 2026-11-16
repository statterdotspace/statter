import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiKeyScope } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { API_KEY_SCOPES_METADATA_KEY } from '../constants/metadata.constants';

/**
 * Checks the key carries every scope the route declared via `@ApiKeyAuth()`.
 * Runs after {@link ApiKeyAuthGuard}, which resolves the key; with no key on
 * the request there is nothing to judge yet, so it passes.
 */
@Injectable()
export class ApiKeyScopesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<ApiKeyScope[]>(
      API_KEY_SCOPES_METADATA_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<RequestContext>();
    const apiKey = request.apiKey;

    if (!apiKey) return true;

    const granted = new Set(apiKey.scopes ?? []);
    const missing = required.filter((scope) => !granted.has(scope));

    if (missing.length > 0) {
      throw new ForbiddenException(`API key is missing the ${missing.join(', ')} scope`);
    }

    return true;
  }
}
