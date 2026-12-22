// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IntegrationTargetOrm } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

export const CurrentIntegrationTarget = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IntegrationTargetOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.integrationTarget ?? null;
  }
);
