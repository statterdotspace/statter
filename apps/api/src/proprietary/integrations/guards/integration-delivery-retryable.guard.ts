// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { IntegrationDeliveryStatus } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

/** Only a delivery Statter gave up on can be sent again; a pending one is still being retried. */
@Injectable()
export class IntegrationDeliveryRetryableGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const delivery = request.integrationDelivery;
    if (!request.user || !delivery) return true;

    if (delivery.status !== IntegrationDeliveryStatus.DEAD) {
      throw new ConflictException('Only failed deliveries can be retried');
    }

    return true;
  }
}
