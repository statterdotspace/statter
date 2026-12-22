// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../../core/types/request-context.types';
import { validateIntegrationTargetConfig } from '../lib/validate-target-config';

@Injectable()
export class IntegrationTargetConfigGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const connection = request.integrationConnection;
    if (!connection) return true;

    const body = (request.body ?? {}) as { config?: unknown };
    if (request.integrationTarget && body.config === undefined) return true;

    try {
      body.config = validateIntegrationTargetConfig(body.config);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    return true;
  }
}
