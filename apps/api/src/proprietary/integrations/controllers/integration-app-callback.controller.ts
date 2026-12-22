// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Query,
  Redirect,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiExcludeController } from '@nestjs/swagger';
import {
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
  UserOrm,
  WorkspaceOrm,
} from '@statter/database';
import { parseKeyring, sealSecretWithKeyring } from '@statter/utils';
import type { Request } from 'express';
import { Auth } from '../../../auth/decorators/auth.decorator';
import { CurrentUser } from '../../../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../../../core/audit/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../../../core/audit/audit-record.event';
import { buildAuditEvent } from '../../../core/audit/build-audit-event';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import { getProviderStatus } from '../../../core/lib/safe-http';
import { CurrentWorkspace } from '../../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../../workspace/guards/workspace-exists.guard';
import { WorkspaceMemberGuard } from '../../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../../workspace/guards/workspace-write.guard';
import { getWorkspacePlan } from '../../../workspace/helpers/workspace-entitlement';
import { IntegrationStateFor } from '../constants/integration-callback.constants';
import { CurrentIntegrationConnection } from '../decorators/current-integration-connection.decorator';
import { IntegrationCallbackExceptionFilter } from '../filters/integration-callback-exception.filter';
import { IntegrationCallbackStateGuard } from '../guards/integration-callback-state.guard';
import { IntegrationConnectionExistsGuard } from '../guards/integration-connection-exists.guard';
import { IntegrationConnectionPendingGuard } from '../guards/integration-connection-pending.guard';
import {
  GITHUB_APP_SLUG_PATTERN,
  GITHUB_INSTALLATION_ID_PATTERN,
  GITHUB_MANIFEST_CODE_PATTERN,
  buildGithubAppInstallUrl,
} from '../lib/github-app-manifest';
import { IntegrationCallbackErrorCode } from '../lib/integration-callback-error-code';
import { buildFrontendUrl, buildProviderContext } from '../lib/integration-context';
import { sealCredentials } from '../lib/integration-secrets';
import { getGithubWebUrl } from '../providers/github/github-api-url';
import { GithubAppService } from '../providers/github/github-app.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationStateService } from '../services/integration-state.service';

@ApiExcludeController()
@Controller('integrations/connect/github')
@UseFilters(IntegrationCallbackExceptionFilter)
@UseGuards(IntegrationCallbackStateGuard)
@Auth()
export class IntegrationAppCallbackController {
  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly stateService: IntegrationStateService,
    private readonly githubApp: GithubAppService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get('manifest-callback')
  @IntegrationStateFor('manifest')
  @Redirect()
  @UseGuards(
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    WorkspaceWriteGuard,
    IntegrationConnectionExistsGuard,
    IntegrationConnectionPendingGuard
  )
  async manifestCallback(
    @Query('code') code: string | undefined,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    if (!code || !GITHUB_MANIFEST_CODE_PATTERN.test(code)) {
      throw new HttpException(IntegrationCallbackErrorCode.INVALID_CODE, 400);
    }

    const app = await this.githubApp.convertManifest(connection.baseUrl, code).catch(() => {
      throw new HttpException(IntegrationCallbackErrorCode.CONVERSION_FAILED, 422);
    });
    if (!GITHUB_APP_SLUG_PATTERN.test(app.slug) || !app.pem || !app.webhook_secret) {
      throw new HttpException(IntegrationCallbackErrorCode.CONVERSION_FAILED, 422);
    }

    const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));
    await this.connectionService.updateById(connection.id, {
      name: `GitHub App · ${app.slug}`,
      credentials: sealCredentials(
        {
          appId: String(app.id),
          slug: app.slug,
          clientId: app.client_id,
          clientSecret: app.client_secret,
          privateKey: app.pem,
        },
        keyring
      ),
      webhookSecret: sealSecretWithKeyring(app.webhook_secret, keyring),
      settings: { ...connection.settings, appSlug: app.slug },
    });

    const state = await this.stateService.issue({
      connectionId: connection.id,
      workspaceId: workspace.id,
      userId: user.id,
      purpose: 'install',
    });

    return { url: buildGithubAppInstallUrl(getGithubWebUrl(connection.baseUrl), app.slug, state) };
  }

  @Get('installation-callback')
  @IntegrationStateFor('install')
  @Redirect()
  @UseGuards(
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    WorkspaceWriteGuard,
    IntegrationConnectionExistsGuard,
    IntegrationConnectionPendingGuard
  )
  async installationCallback(
    @Query('installation_id') installationId: string | undefined,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Req() request: Request
  ) {
    if (!installationId || !GITHUB_INSTALLATION_ID_PATTERN.test(installationId)) {
      throw new HttpException(IntegrationCallbackErrorCode.INSTALLATION_NOT_OWNED, 403);
    }

    const withSecrets = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connection.id,
      workspace.id
    );
    if (!withSecrets) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 404);

    const context = buildProviderContext(
      { ...withSecrets, externalAccountId: installationId },
      parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
    );

    const verified = await this.githubApp
      .verifyInstallation(context, installationId)
      .catch((error) => {
        const status = getProviderStatus(error);
        const isRefusal =
          status === HttpStatus.NOT_FOUND ||
          status === HttpStatus.UNAUTHORIZED ||
          status === HttpStatus.FORBIDDEN;
        throw new HttpException(
          isRefusal
            ? IntegrationCallbackErrorCode.INSTALLATION_NOT_OWNED
            : IntegrationCallbackErrorCode.INSTALLATION_FAILED,
          isRefusal ? HttpStatus.FORBIDDEN : HttpStatus.UNPROCESSABLE_ENTITY
        );
      });

    const changes: Partial<IntegrationConnectionOrm> = {
      name: `GitHub · ${verified.accountName}`,
      externalAccountId: installationId,
      externalAccountName: verified.accountName,
      settings: { ...connection.settings, botUserId: verified.botUserId },
      lastError: null,
      lastErrorAt: null,
    };

    const isReconnect = connection.status === IntegrationConnectionStatus.NEEDS_REAUTH;
    let saved: IntegrationConnectionOrm | null;
    if (isReconnect) {
      saved = await this.connectionService.updateIfStatusIn(
        connection.id,
        [IntegrationConnectionStatus.NEEDS_REAUTH],
        { ...changes, status: IntegrationConnectionStatus.ACTIVE }
      );
      if (!saved) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 409);
    } else {
      const { maxConnections } = getIntegrationCapabilities(getWorkspacePlan(workspace));
      saved = await this.connectionService.activateWithinLimit(
        connection.id,
        workspace.id,
        changes,
        maxConnections
      );
    }
    if (!saved) throw new HttpException(IntegrationCallbackErrorCode.PLAN_LIMIT, 403);
    await this.githubApp.invalidateToken(connection.id);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: isReconnect
          ? AuditLogAction.INTEGRATION_UPDATED
          : AuditLogAction.INTEGRATION_CONNECTED,
        targetType: 'integration',
        targetId: connection.id,
        targetLabel: saved.name,
        metadata: {
          provider: connection.provider,
          authVariant: 'github_app',
          reauthorized: isReconnect,
        },
      })
    );

    return {
      url: buildFrontendUrl(this.configService, `${workspace.slug}/integrations?connected=github`),
    };
  }
}
