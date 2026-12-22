// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ConfigService } from '@nestjs/config';
import { IntegrationConnectionOrm, IntegrationProvider } from '@statter/database';
import { joinUrl, parseKeyring, SecretKeyring, removeTrailingSlashes } from '@statter/utils';
import {
  IIssueTrackerProvider,
  ProviderContext,
} from '../providers/issue-tracker-provider.interface';
import type { IssueTrackerRegistry } from '../issue-tracker.registry';
import type { IntegrationConnectionService } from '../services/integration-connection.service';
import { openCredentials } from './integration-secrets';

const DEFAULT_WEBHOOK_BASE_URL = 'http://localhost:4000';

export const buildApiUrl = (configService: ConfigService, path: string): string => {
  const base =
    configService.get<string>('integrations.callbackBaseUrl') ||
    configService.get<string>('integrations.webhookBaseUrl') ||
    DEFAULT_WEBHOOK_BASE_URL;
  return joinUrl(joinUrl(base, 'api'), path);
};

export const buildFrontendUrl = (configService: ConfigService, path: string): string => {
  const base = configService.get<string>('app.frontendUrl') || 'http://localhost:3000';
  return joinUrl(base, path);
};

export const buildWebhookUrl = (
  configService: ConfigService,
  provider: IntegrationProvider,
  connectionId: string
): string => {
  const base = configService.get<string>('integrations.webhookBaseUrl') || DEFAULT_WEBHOOK_BASE_URL;
  return `${removeTrailingSlashes(base)}/api/integrations/webhooks/${provider}/${connectionId}`;
};

export const buildProviderContext = (
  connection: Pick<
    IntegrationConnectionOrm,
    'id' | 'workspaceId' | 'baseUrl' | 'credentials' | 'settings' | 'externalAccountId'
  >,
  keyring: SecretKeyring
): ProviderContext => ({
  connectionId: connection.id,
  workspaceId: connection.workspaceId,
  externalAccountId: connection.externalAccountId,
  baseUrl: connection.baseUrl,
  credentials: openCredentials(connection.credentials, keyring),
  settings: connection.settings ?? {},
});

export const loadProviderContext = async (
  connection: Pick<IntegrationConnectionOrm, 'id' | 'workspaceId' | 'provider'>,
  deps: {
    connectionService: IntegrationConnectionService;
    registry: IssueTrackerRegistry;
    configService: ConfigService;
  }
): Promise<{ provider: IIssueTrackerProvider; context: ProviderContext } | null> => {
  const provider = deps.registry.get(connection.provider);
  const withSecrets = await deps.connectionService.findWithSecretsByIdAndWorkspaceId(
    connection.id,
    connection.workspaceId
  );
  if (!provider || !withSecrets) return null;

  return {
    provider,
    context: buildProviderContext(
      withSecrets,
      parseKeyring(deps.configService.get<string>('integrations.secretsKeys'))
    ),
  };
};
