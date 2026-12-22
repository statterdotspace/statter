// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  Body,
  Controller,
  ConflictException,
  ForbiddenException,
  HttpCode,
  Param,
  ParseEnumPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  IntegrationAuthVariant,
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
  IntegrationProvider,
  UserOrm,
  WorkspaceOrm,
} from '@statter/database';
import { parseKeyring, sealSecretWithKeyring, toDto } from '@statter/utils';
import { Auth } from '../../../auth/decorators/auth.decorator';
import { CurrentUser } from '../../../auth/decorators/current-user.decorator';
import { ApiWorkspaceScoped } from '../../../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../../../core/swagger/swagger.tags';
import { CurrentWorkspace } from '../../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../../workspace/guards/workspace-write.guard';
import { CurrentIntegrationConnection } from '../decorators/current-integration-connection.decorator';
import { CreateGithubAppManifestDto } from '../dto/request/create-github-app-manifest.dto';
import { GithubAppSetupResponseDto } from '../dto/response/github-app-setup-response.dto';
import { IntegrationAppVariantGuard } from '../guards/integration-app-variant.guard';
import { IntegrationConnectionExistsGuard } from '../guards/integration-connection-exists.guard';
import { IntegrationPendingLimitGuard } from '../guards/integration-pending-limit.guard';
import { IntegrationStateService } from '../services/integration-state.service';
import { getGithubWebUrl } from '../providers/github/github-api-url';
import {
  buildGithubAppEntryUrl,
  buildGithubAppInstallUrl,
  buildGithubAppManifest,
} from '../lib/github-app-manifest';
import { CreateGitlabAppDto } from '../dto/request/create-gitlab-app.dto';
import { OauthAuthorizationResponseDto } from '../dto/response/oauth-authorization-response.dto';
import {
  MAX_PENDING_SETUPS_PER_WORKSPACE,
  PENDING_GITHUB_APP_NAME,
  PENDING_LIMIT_MESSAGE,
  RequireIntegrationAuthVariant,
} from '../constants/integration-callback.constants';
import { GithubAppService } from '../providers/github/github-app.service';
import { buildGitlabAuthorizeUrl, createPkce } from '../lib/gitlab-oauth';
import { isCloudBaseUrl } from '../lib/integration-hosts';
import { IntegrationBaseUrlGuard } from '../guards/integration-base-url.guard';
import { IntegrationLimitGuard } from '../guards/integration-limit.guard';
import { IntegrationProviderAvailableGuard } from '../guards/integration-provider-available.guard';
import { IntegrationProviderPlanGuard } from '../guards/integration-provider-plan.guard';
import { buildApiUrl, buildFrontendUrl, buildWebhookUrl } from '../lib/integration-context';
import { generateWebhookSecret, sealCredentials } from '../lib/integration-secrets';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@ApiTags(SWAGGER_TAGS.INTEGRATIONS)
@ApiWorkspaceScoped()
@Controller('integrations/connect')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class IntegrationConnectController {
  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly configService: ConfigService,
    private readonly stateService: IntegrationStateService,
    private readonly githubApp: GithubAppService
  ) {}

  @Post(':provider/app-manifest')
  @UseGuards(
    WorkspaceWriteGuard,
    IntegrationProviderAvailableGuard,
    IntegrationAppVariantGuard,
    IntegrationProviderPlanGuard,
    IntegrationLimitGuard,
    IntegrationPendingLimitGuard,
    IntegrationBaseUrlGuard
  )
  @ApiParam({ name: 'provider', enum: IntegrationProvider })
  @ApiOperation({
    summary: 'Start connecting a tracker as an app',
    description:
      'Creates an unfinished connection and returns what the browser must submit to the tracker to create the app (GitHub App manifest flow). Requires write access and available plan quota.',
  })
  @ApiCreatedResponse({ type: GithubAppSetupResponseDto })
  async startApp(
    @Param('provider', new ParseEnumPipe(IntegrationProvider)) providerName: IntegrationProvider,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateGithubAppManifestDto
  ) {
    const githubUrl = getGithubWebUrl(dto.baseUrl ?? null);
    const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));

    const connection = await this.connectionService.createPending(
      {
        workspaceId: workspace.id,
        provider: providerName,
        name: PENDING_GITHUB_APP_NAME,
        status: IntegrationConnectionStatus.PENDING_SETUP,
        baseUrl: isCloudBaseUrl(providerName, githubUrl) ? null : githubUrl,
        credentials: sealCredentials({ v: 1 }, keyring),
        webhookSecret: sealSecretWithKeyring(generateWebhookSecret(), keyring),
        settings: {
          authVariant: IntegrationAuthVariant.GITHUB_APP,
          org: dto.org ?? null,
        },
        createdById: user.id,
      },
      MAX_PENDING_SETUPS_PER_WORKSPACE
    );
    if (!connection) throw new ForbiddenException(PENDING_LIMIT_MESSAGE);

    return toDto(GithubAppSetupResponseDto, await this.buildSetup(connection, workspace, user));
  }

  @Post(':provider/:integrationId/continue')
  @HttpCode(200)
  @UseGuards(WorkspaceWriteGuard, IntegrationAppVariantGuard, IntegrationConnectionExistsGuard)
  @ApiParam({ name: 'provider', enum: IntegrationProvider })
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Unfinished connection id.' })
  @ApiOperation({
    summary: 'Continue an unfinished app setup',
    description:
      'Returns the next step for a connection that is still waiting for its app to be created or installed. Requires write access.',
  })
  @ApiOkResponse({ type: GithubAppSetupResponseDto })
  async continueApp(
    @Param('provider', new ParseEnumPipe(IntegrationProvider)) providerName: IntegrationProvider,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    const isContinuable =
      connection.provider === providerName &&
      connection.settings?.authVariant === IntegrationAuthVariant.GITHUB_APP &&
      (connection.status === IntegrationConnectionStatus.PENDING_SETUP ||
        (connection.status === IntegrationConnectionStatus.NEEDS_REAUTH &&
          Boolean(connection.settings.appSlug)));
    if (!isContinuable) throw new ConflictException('This connection has no unfinished setup');

    await this.githubApp.invalidateToken(connection.id);

    return toDto(GithubAppSetupResponseDto, await this.buildSetup(connection, workspace, user));
  }

  private async buildSetup(
    connection: IntegrationConnectionOrm,
    workspace: WorkspaceOrm,
    user: UserOrm
  ) {
    const githubUrl = getGithubWebUrl(connection.baseUrl);
    const { appSlug, org } = connection.settings;

    if (appSlug) {
      const state = await this.stateService.issue({
        connectionId: connection.id,
        workspaceId: workspace.id,
        userId: user.id,
        purpose: 'install',
      });
      return {
        connectionId: connection.id,
        url: buildGithubAppInstallUrl(githubUrl, appSlug, state),
        manifest: null,
        state,
      };
    }

    const state = await this.stateService.issue({
      connectionId: connection.id,
      workspaceId: workspace.id,
      userId: user.id,
      purpose: 'manifest',
    });
    return {
      connectionId: connection.id,
      url: buildGithubAppEntryUrl(githubUrl, org ?? null, state),
      manifest: buildGithubAppManifest({
        workspaceSlug: workspace.slug,
        frontendUrl: buildFrontendUrl(this.configService, ''),
        webhookUrl: buildWebhookUrl(this.configService, connection.provider, connection.id),
        redirectUrl: buildApiUrl(
          this.configService,
          'integrations/connect/github/manifest-callback'
        ),
        setupUrl: buildApiUrl(
          this.configService,
          'integrations/connect/github/installation-callback'
        ),
      }),
      state,
    };
  }

  @Post(':provider/app')
  @UseGuards(
    WorkspaceWriteGuard,
    IntegrationProviderAvailableGuard,
    IntegrationAppVariantGuard,
    IntegrationProviderPlanGuard,
    IntegrationLimitGuard,
    IntegrationPendingLimitGuard,
    IntegrationBaseUrlGuard
  )
  @RequireIntegrationAuthVariant(IntegrationAuthVariant.OAUTH_APP)
  @ApiParam({ name: 'provider', enum: IntegrationProvider })
  @ApiOperation({
    summary: 'Start connecting a tracker through your own OAuth application',
    description:
      'Stores the application credentials sealed in an unfinished connection and returns the tracker authorization URL to send the browser to. Requires write access and available plan quota.',
  })
  @ApiCreatedResponse({ type: OauthAuthorizationResponseDto })
  async startOauthApp(
    @Param('provider', new ParseEnumPipe(IntegrationProvider)) providerName: IntegrationProvider,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateGitlabAppDto
  ) {
    const baseUrl = dto.baseUrl && !isCloudBaseUrl(providerName, dto.baseUrl) ? dto.baseUrl : null;
    const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));

    const connection = await this.connectionService.createPending(
      {
        workspaceId: workspace.id,
        provider: providerName,
        name: dto.name ?? 'GitLab',
        status: IntegrationConnectionStatus.PENDING_SETUP,
        baseUrl,
        credentials: sealCredentials(
          { v: 1, appId: dto.applicationId, clientSecret: dto.applicationSecret },
          keyring
        ),
        webhookSecret: sealSecretWithKeyring(generateWebhookSecret(), keyring),
        settings: {
          authVariant: IntegrationAuthVariant.OAUTH_APP,
          ...(dto.groups?.length ? { groups: dto.groups } : {}),
        },
        createdById: user.id,
      },
      MAX_PENDING_SETUPS_PER_WORKSPACE
    );
    if (!connection) throw new ForbiddenException(PENDING_LIMIT_MESSAGE);

    const pkce = createPkce();
    const state = await this.stateService.issue(
      {
        connectionId: connection.id,
        workspaceId: workspace.id,
        userId: user.id,
        purpose: 'oauth',
      },
      pkce.verifier
    );

    return toDto(OauthAuthorizationResponseDto, {
      connectionId: connection.id,
      url: buildGitlabAuthorizeUrl({
        baseUrl,
        clientId: dto.applicationId,
        redirectUri: buildApiUrl(this.configService, 'integrations/connect/gitlab/callback'),
        state,
        challenge: pkce.challenge,
      }),
    });
  }
}
