// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { IntegrationAuthVariant, IntegrationProvider } from '@statter/database';
import { Reflector } from '@nestjs/core';
import { INTEGRATION_AUTH_VARIANT_KEY } from '../constants/integration-callback.constants';
import { RequestContext } from '../../../core/types/request-context.types';
import { IssueTrackerRegistry } from '../issue-tracker.registry';

@Injectable()
export class IntegrationAppVariantGuard implements CanActivate {
  constructor(
    private readonly registry: IssueTrackerRegistry,
    private readonly reflector: Reflector
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const provider = request.params?.['provider'] as IntegrationProvider | undefined;
    if (!provider) return true;

    const variant =
      this.reflector.get<IntegrationAuthVariant>(
        INTEGRATION_AUTH_VARIANT_KEY,
        context.getHandler()
      ) ?? IntegrationAuthVariant.GITHUB_APP;
    const supported = this.registry.get(provider)?.authVariants.includes(variant);
    if (!supported)
      throw new BadRequestException('This issue tracker cannot be connected as an app');

    return true;
  }
}
