// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationTargetConfig } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { loadProviderContext } from '../lib/integration-context';
import { toUnprocessable } from '../lib/provider-errors';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@Injectable()
export class IntegrationContainerGuard implements CanActivate {
  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const connection = request.integrationConnection;
    if (!connection) return true;

    const body = (request.body ?? {}) as {
      containerId?: unknown;
      config?: IntegrationTargetConfig;
    };
    const target = request.integrationTarget;
    const containerId = target?.containerId ?? body.containerId;
    if (!containerId || typeof containerId !== 'string') return true;
    if (target && !body.config?.includeErrorDetails) return true;

    const loaded = await loadProviderContext(connection, {
      connectionService: this.connectionService,
      registry: this.registry,
      configService: this.configService,
    });
    if (!loaded) throw new NotFoundException('Integration not found');

    const container = await loaded.provider
      .describeContainer(loaded.context, containerId)
      .catch((error: unknown) => toUnprocessable(error, loaded.provider.displayName));

    if (body.config?.includeErrorDetails && container.isPrivate === false) {
      throw new BadRequestException(
        'Error details cannot be sent to a public repository — turn them off or pick a private one'
      );
    }

    return true;
  }
}
