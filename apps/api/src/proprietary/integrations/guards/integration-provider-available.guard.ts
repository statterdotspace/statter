// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';
import { IssueTrackerRegistry } from '../issue-tracker.registry';

@Injectable()
export class IntegrationProviderAvailableGuard implements CanActivate {
  constructor(private readonly registry: IssueTrackerRegistry) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const provider = request.params?.['provider'];
    if (!provider || typeof provider !== 'string') return true;

    if (!this.registry.get(provider as IntegrationProvider)) {
      throw new BadRequestException('This issue tracker is not supported yet');
    }

    return true;
  }
}
