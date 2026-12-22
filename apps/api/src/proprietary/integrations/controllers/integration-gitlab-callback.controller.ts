// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { parseKeyring } from '@statter/utils';
import {
  Controller,
  Get,
  HttpException,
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
import type { RequestContext } from '../../../core/types/request-context.types';
import { Auth } from '../../../auth/decorators/auth.decorator';
import { CurrentUser } from '../../../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../../../core/audit/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../../../core/audit/audit-record.event';
import { buildAuditEvent } from '../../../core/audit/build-audit-event';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import { CurrentWorkspace } from '../../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../../workspace/guards/workspace-exists.guard';
import { WorkspaceMemberGuard } from '../../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../../workspace/guards/workspace-write.guard';
import { getWorkspacePlan } from '../../../workspace/helpers/workspace-entitlement';
import { IntegrationStateFor } from '../constants/integration-callback.constants';
import { CurrentIntegrationConnection } from '../decorators/current-integration-connection.decorator';
import { CurrentIntegrationState } from '../decorators/current-integration-state.decorator';
import { IntegrationCallbackExceptionFilter } from '../filters/integration-callback-exception.filter';
import { IntegrationCallbackStateGuard } from '../guards/integration-callback-state.guard';
import { IntegrationConnectionExistsGuard } from '../guards/integration-connection-exists.guard';
import { IntegrationConnectionPendingGuard } from '../guards/integration-connection-pending.guard';
import { GITLAB_OAUTH_CODE_PATTERN } from '../lib/gitlab-oauth';
import { IntegrationCallbackErrorCode } from '../lib/integration-callback-error-code';
import { buildApiUrl, buildFrontendUrl } from '../lib/integration-context';
import { openCredentials, sealCredentials } from '../lib/integration-secrets';
import { getConnectionIdsAllowedByPlan } from '../lib/plan-allowance';
import { CREDENTIALS_VERSION, GitlabAuthService } from '../providers/gitlab/gitlab-auth.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@ApiExcludeController()
@Controller('integrations/connect/gitlab')
@UseFilters(IntegrationCallbackExceptionFilter)
@UseGuards(IntegrationCallbackStateGuard)
@Auth()
export class IntegrationGitlabCallbackController {
  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly gitlabAuth: GitlabAuthService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get('callback')
  @IntegrationStateFor('oauth', 'reauth')
  @Redirect()
  @UseGuards(
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    WorkspaceWriteGuard,
    IntegrationConnectionExistsGuard,
    IntegrationConnectionPendingGuard
  )
  async callback(
    @Query('code') code: string | undefined,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @CurrentIntegrationState() state: RequestContext['integrationState'],
    @Req() request: RequestContext
  ) {
    if (!code || !GITLAB_OAUTH_CODE_PATTERN.test(code)) {
      throw new HttpException(IntegrationCallbackErrorCode.INVALID_CODE, 400);
    }
    const verifier = state?.data;
    if (!verifier) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 400);

    const withSecrets = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connection.id,
      workspace.id
    );
    if (!withSecrets) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 404);

    const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));
    const credentials = openCredentials(withSecrets.credentials, keyring);
    if (!credentials.appId || !credentials.clientSecret) {
      throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 409);
    }

    const tokens = await this.gitlabAuth
      .exchangeCode(connection.baseUrl, {
        clientId: credentials.appId,
        clientSecret: credentials.clientSecret,
        redirectUri: buildApiUrl(this.configService, 'integrations/connect/gitlab/callback'),
        code,
        verifier,
      })
      .catch(() => {
        throw new HttpException(IntegrationCallbackErrorCode.OAUTH_EXCHANGE_FAILED, 422);
      });

    const identity = await this.gitlabAuth
      .fetchUser(connection.baseUrl, tokens.accessToken)
      .catch(() => {
        throw new HttpException(IntegrationCallbackErrorCode.OAUTH_IDENTITY_FAILED, 422);
      });

    const changes: Partial<IntegrationConnectionOrm> = {
      credentials: sealCredentials({ ...credentials, v: CREDENTIALS_VERSION, ...tokens }, keyring),
      externalAccountId: identity.id,
      externalAccountName: identity.username,
      settings: { ...connection.settings, botUserId: identity.id },
      lastError: null,
      lastErrorAt: null,
    };

    const isReauth = state?.purpose === 'reauth';
    const plan = getIntegrationCapabilities(getWorkspacePlan(workspace));

    let saved: IntegrationConnectionOrm | null;
    if (isReauth) {
      const connections = await this.connectionService.findAllByWorkspaceId(workspace.id);
      const isAllowed = getConnectionIdsAllowedByPlan(connections, plan).has(connection.id);
      saved = await this.connectionService.updateIfStatusIn(
        connection.id,
        [IntegrationConnectionStatus.ACTIVE, IntegrationConnectionStatus.NEEDS_REAUTH],
        {
          ...changes,
          status: isAllowed
            ? IntegrationConnectionStatus.ACTIVE
            : IntegrationConnectionStatus.SUSPENDED,
          ...(isAllowed ? {} : { settings: { ...changes.settings, suspendedFrom: 'active' } }),
        }
      );
      if (!saved) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 409);
    } else {
      saved = await this.connectionService.activateWithinLimit(
        connection.id,
        workspace.id,
        changes,
        plan.maxConnections
      );
      if (!saved) throw new HttpException(IntegrationCallbackErrorCode.PLAN_LIMIT, 403);
    }

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: isReauth
          ? AuditLogAction.INTEGRATION_UPDATED
          : AuditLogAction.INTEGRATION_CONNECTED,
        targetType: 'integration',
        targetId: connection.id,
        targetLabel: saved.name,
        metadata: {
          provider: connection.provider,
          authVariant: 'oauth_app',
          reauthorized: isReauth,
        },
      })
    );

    return {
      url: buildFrontendUrl(this.configService, `${workspace.slug}/integrations?connected=gitlab`),
    };
  }
}
