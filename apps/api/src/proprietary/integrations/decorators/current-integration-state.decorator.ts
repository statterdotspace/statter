// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestContext } from '../../../core/types/request-context.types';

export const CurrentIntegrationState = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestContext['integrationState'] | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.integrationState ?? null;
  }
);
