// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { parseKeyring } from '@statter/utils';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getProviderStatus, providerError, safeRequest } from '../../../../core/lib/safe-http';
import { RedisService } from '../../../../core/modules/redis/redis.service';
import { getGitlabWebUrl } from '../../lib/gitlab-oauth';
import { openCredentials, sealCredentials } from '../../lib/integration-secrets';
import { IntegrationConnectionService } from '../../services/integration-connection.service';
import { IntegrationCredentials, ProviderContext } from '../issue-tracker-provider.interface';

export const REFRESH_MARGIN_MS = 5 * 60 * 1000;
export const REFRESH_LOCK_TTL_MS = 30_000;
export const CREDENTIALS_VERSION = 1;

const WAIT_ATTEMPTS = 6;
const WAIT_STEP_MS = 500;

export const refreshLockKey = (connectionId: string): string =>
  `integration:refresh:${connectionId}`;

interface GitlabTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
}

export interface GitlabTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const isFresh = (credentials: IntegrationCredentials, now = Date.now()): boolean =>
  Boolean(credentials.accessToken) &&
  typeof credentials.expiresAt === 'number' &&
  credentials.expiresAt - now > REFRESH_MARGIN_MS;

@Injectable()
export class GitlabAuthService {
  private readonly logger = new Logger(GitlabAuthService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly connectionService: IntegrationConnectionService,
    private readonly configService: ConfigService
  ) {}

  async exchangeCode(
    baseUrl: string | null,
    params: {
      clientId: string;
      clientSecret: string;
      redirectUri: string;
      code: string;
      verifier: string;
    }
  ): Promise<GitlabTokens> {
    return this.requestTokens(baseUrl, {
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
      grant_type: 'authorization_code',
      redirect_uri: params.redirectUri,
      code_verifier: params.verifier,
    });
  }

  async fetchUser(
    baseUrl: string | null,
    accessToken: string
  ): Promise<{ id: string; username: string }> {
    const { data } = await safeRequest<{ id: number; username: string }>({
      method: 'GET',
      url: `${getGitlabWebUrl(baseUrl)}/api/v4/user`,
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return { id: String(data.id), username: data.username };
  }

  async getAccessToken(context: ProviderContext, rejectedToken?: string): Promise<string> {
    const { credentials } = context;
    if (!rejectedToken && isFresh(credentials)) return credentials.accessToken as string;

    const { connectionId, workspaceId } = context;
    if (!connectionId || !workspaceId) throw providerError('Missing connection', 401);

    const stale = rejectedToken ?? credentials.accessToken;
    const lockKey = refreshLockKey(connectionId);

    if (!(await this.redisService.setIfAbsent(lockKey, '1', REFRESH_LOCK_TTL_MS))) {
      return this.waitForRefreshed(context, stale);
    }

    try {
      const current = await this.readCredentials(connectionId, workspaceId);
      context.credentials = current;
      if (isFresh(current) && current.accessToken !== stale) return current.accessToken as string;

      return await this.refresh(context, current);
    } finally {
      await this.redisService.del(lockKey);
    }
  }

  private async refresh(
    context: ProviderContext,
    current: IntegrationCredentials
  ): Promise<string> {
    if (!current.refreshToken || !current.appId || !current.clientSecret) {
      throw providerError('GitLab application is not authorized', 401);
    }

    let tokens: GitlabTokens;
    try {
      tokens = await this.requestTokens(context.baseUrl, {
        client_id: current.appId,
        client_secret: current.clientSecret,
        refresh_token: current.refreshToken,
        grant_type: 'refresh_token',
      });
    } catch (error) {
      const status = getProviderStatus(error);
      if (
        status === HttpStatus.BAD_REQUEST ||
        status === HttpStatus.UNAUTHORIZED ||
        status === HttpStatus.FORBIDDEN
      ) {
        throw providerError('GitLab rejected the refresh token', 401);
      }
      throw error;
    }

    const next: IntegrationCredentials = { ...current, v: CREDENTIALS_VERSION, ...tokens };
    await this.connectionService.updateById(context.connectionId as string, {
      credentials: sealCredentials(
        next,
        parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
      ),
    });
    context.credentials = next;
    return next.accessToken as string;
  }

  private async waitForRefreshed(
    context: ProviderContext,
    stale: string | undefined
  ): Promise<string> {
    const { connectionId, workspaceId } = context;

    for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt += 1) {
      const current = await this.readCredentials(connectionId as string, workspaceId as string);
      if (isFresh(current) && current.accessToken !== stale) {
        context.credentials = current;
        return current.accessToken as string;
      }
      await pause(WAIT_STEP_MS);
    }

    this.logger.warn(`Token refresh of connection=${connectionId} is taking too long`);
    throw providerError('GitLab token refresh in progress', null);
  }

  private async readCredentials(
    connectionId: string,
    workspaceId: string
  ): Promise<IntegrationCredentials> {
    const connection = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connectionId,
      workspaceId
    );
    if (!connection) throw providerError('Connection not found', 401);

    return openCredentials(
      connection.credentials,
      parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
    );
  }

  private async requestTokens(
    baseUrl: string | null,
    body: Record<string, string>
  ): Promise<GitlabTokens> {
    const { data } = await safeRequest<GitlabTokenResponse>({
      method: 'POST',
      url: `${getGitlabWebUrl(baseUrl)}/oauth/token`,
      data: body,
    });

    if (!data.access_token || !data.refresh_token) {
      throw providerError('GitLab returned no tokens', 401);
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in ?? 7200) * 1000,
    };
  }
}
