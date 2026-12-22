// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { getProviderStatus, providerError, safeRequest } from '../../../../core/lib/safe-http';
import { RedisService } from '../../../../core/modules/redis/redis.service';
import { ProviderContext } from '../issue-tracker-provider.interface';
import { getGithubApiUrl } from './github-api-url';
import { signGithubAppJwt } from './github-app-jwt';

export const INSTALLATION_TOKEN_TTL_MS = 50 * 60 * 1000;

export const installationTokenCacheKey = (connectionId: string): string =>
  `integration:gh:token:${connectionId}`;

export interface GithubManifestConversion {
  id: number;
  slug: string;
  client_id: string;
  client_secret: string;
  webhook_secret: string | null;
  pem: string;
  html_url: string;
}

export interface GithubInstallation {
  id: number;
  app_id: number;
  account: { login: string; id: number } | null;
}

export interface VerifiedInstallation {
  accountName: string;
  botUserId: string | null;
}

const HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'Statter-Integrations',
};

@Injectable()
export class GithubAppService {
  constructor(private readonly redisService: RedisService) {}

  async convertManifest(baseUrl: string | null, code: string): Promise<GithubManifestConversion> {
    const { data } = await safeRequest<GithubManifestConversion>({
      method: 'POST',
      url: `${getGithubApiUrl(baseUrl)}/app-manifests/${code}/conversions`,
      headers: HEADERS,
    });
    return data;
  }

  async getInstallationToken(context: ProviderContext, forceRefresh = false): Promise<string> {
    const { connectionId } = context;
    if (!connectionId) throw providerError('Missing connection', 401);

    const cacheKey = installationTokenCacheKey(connectionId);
    if (!forceRefresh) {
      const cached = await this.redisService.get(cacheKey);
      if (cached) return cached;
    }

    const installationId = this.requireInstallationId(context);
    try {
      const { data } = await safeRequest<{ token: string }>({
        method: 'POST',
        url: `${getGithubApiUrl(context.baseUrl)}/app/installations/${installationId}/access_tokens`,
        headers: { ...HEADERS, Authorization: `Bearer ${this.signJwt(context)}` },
      });
      await this.redisService.set(cacheKey, data.token, INSTALLATION_TOKEN_TTL_MS);
      return data.token;
    } catch (error) {
      if (getProviderStatus(error) === 404) {
        throw providerError('GitHub App installation not found', 401);
      }
      throw error;
    }
  }

  async invalidateToken(connectionId: string): Promise<void> {
    await this.redisService.del(installationTokenCacheKey(connectionId));
  }

  async fetchInstallation(
    context: ProviderContext,
    installationId: string
  ): Promise<GithubInstallation> {
    const { data } = await safeRequest<GithubInstallation>({
      method: 'GET',
      url: `${getGithubApiUrl(context.baseUrl)}/app/installations/${installationId}`,
      headers: { ...HEADERS, Authorization: `Bearer ${this.signJwt(context)}` },
    });
    return data;
  }

  async verifyInstallation(
    context: ProviderContext,
    installationId: string
  ): Promise<VerifiedInstallation> {
    const installation = await this.fetchInstallation(context, installationId);
    const { appId, slug } = context.credentials;

    if (!installation.account || String(installation.app_id) !== appId) {
      throw providerError('Installation does not belong to this app', 404);
    }

    const token = await this.getInstallationToken(
      { ...context, externalAccountId: installationId },
      true
    );
    const botUserId = await this.fetchBotUserId(context, slug ?? '', token);

    return { accountName: installation.account.login, botUserId };
  }

  private async fetchBotUserId(
    context: ProviderContext,
    slug: string,
    token: string
  ): Promise<string | null> {
    const { data } = await safeRequest<{ id: number }>({
      method: 'GET',
      url: `${getGithubApiUrl(context.baseUrl)}/users/${encodeURIComponent(`${slug}[bot]`)}`,
      headers: { ...HEADERS, Authorization: `Bearer ${token}` },
    });
    return typeof data.id === 'number' ? String(data.id) : null;
  }

  private signJwt(context: ProviderContext): string {
    const { appId, privateKey } = context.credentials;
    if (!appId || !privateKey) throw providerError('GitHub App is not configured', 401);
    return signGithubAppJwt(appId, privateKey);
  }

  private requireInstallationId(context: ProviderContext): string {
    if (!context.externalAccountId) throw providerError('GitHub App is not installed', 401);
    return context.externalAccountId;
  }
}
