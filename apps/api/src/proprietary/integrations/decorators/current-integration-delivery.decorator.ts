// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IntegrationDeliveryOrm } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

export const CurrentIntegrationDelivery = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IntegrationDeliveryOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.integrationDelivery ?? null;
  }
);
