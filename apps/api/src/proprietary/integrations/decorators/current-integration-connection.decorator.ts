// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IntegrationConnectionOrm } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

export const CurrentIntegrationConnection = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IntegrationConnectionOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.integrationConnection ?? null;
  }
);
