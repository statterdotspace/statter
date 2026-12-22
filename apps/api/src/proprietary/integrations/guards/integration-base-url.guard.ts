// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';
import { assertPublicUrl, isUnsafeUrlError } from '../../../core/lib/safe-http';
import { normalizeBaseUrl } from '../lib/integration-hosts';

@Injectable()
export class IntegrationBaseUrlGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const provider = request.params?.['provider'] as IntegrationProvider | undefined;
    if (!provider) return true;

    const body = (request.body ?? {}) as { baseUrl?: unknown };
    const baseUrl =
      typeof body.baseUrl === 'string' && body.baseUrl.trim() ? body.baseUrl.trim() : null;

    if (!baseUrl) return true;

    try {
      await assertPublicUrl(baseUrl);
    } catch (error) {
      if (isUnsafeUrlError(error)) {
        throw new BadRequestException(`baseUrl is not allowed: ${error.message}`);
      }
      throw error;
    }

    body.baseUrl = normalizeBaseUrl(baseUrl);
    return true;
  }
}
