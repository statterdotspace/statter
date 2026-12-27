// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../../core/types/request-context.types';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';

@Injectable()
export class IntegrationDeliveryExistsGuard implements CanActivate {
  constructor(private readonly deliveryService: IntegrationDeliveryService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const deliveryId = request.params?.['deliveryId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!deliveryId || typeof deliveryId !== 'string' || !workspaceId) return true;

    if (!isUUID(deliveryId)) throw new NotFoundException('Delivery not found');

    const delivery = await this.deliveryService.findByIdAndWorkspaceId(deliveryId, workspaceId);
    if (!delivery) throw new NotFoundException('Delivery not found');

    request.integrationDelivery = delivery;
    return true;
  }
}
