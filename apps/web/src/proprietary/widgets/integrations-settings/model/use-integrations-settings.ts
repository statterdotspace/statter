// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useState } from 'react';
import {
  buildExternalIssueUrl,
  INTEGRATION_PROVIDERS,
  useAllIntegrationTargets,
  useIntegrationCapabilities,
  useIntegrationDeliveries,
  useIntegrations,
} from '@/proprietary/entities/integration';
import type {
  IntegrationConnection,
  IntegrationDelivery,
  IntegrationDeliveryFilter,
  IntegrationProvider,
  IntegrationTarget,
} from '@/proprietary/entities/integration';
import {
  useCancelIntegrationSetup,
  useConfigureIntegrationTarget,
  useConnectGithubApp,
  useConnectGitlabApp,
  useDisconnectIntegration,
  useIntegrationReturn,
  useManageIntegration,
} from '@/proprietary/features/integration';

export type ProviderTileState = 'available' | 'connected' | 'coming_soon' | 'locked' | 'limit';

export interface ProviderTile {
  provider: IntegrationProvider;
  state: ProviderTileState;
  connectedCount: number;
}

export interface DeliveryRow {
  delivery: IntegrationDelivery;
  provider: IntegrationProvider | null;
  targetName: string | null;
  issueUrl: string | null;
}

export const useIntegrationsSettings = () => {
  const [deliveriesPage, setDeliveriesPage] = useState(1);
  const [deliveryFilter, setDeliveryFilterState] = useState<IntegrationDeliveryFilter>('all');
  const [isLogOpen, setIsLogOpen] = useState(false);

  const connectionsQuery = useIntegrations();
  const capabilitiesQuery = useIntegrationCapabilities();
  const targetsQuery = useAllIntegrationTargets();
  const deliveriesQuery = useIntegrationDeliveries(deliveriesPage, deliveryFilter);

  const githubApp = useConnectGithubApp();
  const gitlabApp = useConnectGitlabApp();
  const cancel = useCancelIntegrationSetup();
  const configureTarget = useConfigureIntegrationTarget();
  const disconnect = useDisconnectIntegration();
  const manage = useManageIntegration();

  useIntegrationReturn();

  const connections = connectionsQuery.data ?? [];
  const capabilities = capabilitiesQuery.data ?? null;
  const hasAccess = (capabilities?.maxConnections ?? 0) > 0;
  const isQuotaReached = capabilities ? capabilities.used >= capabilities.maxConnections : false;

  const targetsByConnection = new Map<string, IntegrationTarget[]>();
  for (const target of targetsQuery.data ?? []) {
    const list = targetsByConnection.get(target.connectionId) ?? [];
    list.push(target);
    targetsByConnection.set(target.connectionId, list);
  }

  const connectionsById = new Map<string, IntegrationConnection>(
    connections.map((connection) => [connection.id, connection])
  );
  const targetsById = new Map<string, IntegrationTarget>(
    (targetsQuery.data ?? []).map((target) => [target.id, target])
  );

  const providerTiles: ProviderTile[] = INTEGRATION_PROVIDERS.map((provider) => {
    const connectedCount = connections.filter(
      (connection) => connection.provider === provider && connection.status !== 'pending_setup'
    ).length;
    const isAvailable = capabilities?.availableProviders.includes(provider) ?? false;

    const state: ProviderTileState = !isAvailable
      ? 'coming_soon'
      : !hasAccess
        ? 'locked'
        : connectedCount > 0
          ? 'connected'
          : isQuotaReached
            ? 'limit'
            : 'available';

    return { provider, state, connectedCount };
  });

  const deliveryRows: DeliveryRow[] = (deliveriesQuery.data?.data ?? []).map((delivery) => {
    const connection = connectionsById.get(delivery.connectionId) ?? null;
    return {
      delivery,
      provider: connection?.provider ?? null,
      targetName: delivery.targetId ? (targetsById.get(delivery.targetId)?.name ?? null) : null,
      issueUrl: connection
        ? buildExternalIssueUrl(connection.provider, connection.baseUrl, delivery.externalRef)
        : null,
    };
  });

  const openConnect = (provider: IntegrationProvider) => {
    if (provider === 'github') githubApp.open();
    else if (provider === 'gitlab') gitlabApp.open();
  };

  const reconnect = (connection: IntegrationConnection) => {
    if (connection.authVariant === 'github_app') githubApp.continueSetup(connection);
    else gitlabApp.reauthorize(connection);
  };

  const continueSetup = (connection: IntegrationConnection) => {
    if (connection.authVariant === 'oauth_app') gitlabApp.reauthorize(connection);
    else githubApp.continueSetup(connection);
  };

  const continuingId = gitlabApp.reauthorizingId ?? githubApp.continuingId;

  return {
    connections,
    targetsByConnection,
    providerTiles,
    isLoading: connectionsQuery.isLoading || capabilitiesQuery.isLoading,
    isError: connectionsQuery.isError || capabilitiesQuery.isError,
    retry: () => {
      void connectionsQuery.refetch();
      void capabilitiesQuery.refetch();
    },
    capabilities,
    hasAccess,
    isQuotaReached,
    deliveryRows,
    deliveriesMeta: deliveriesQuery.data?.meta ?? null,
    isLoadingDeliveries: deliveriesQuery.isLoading,
    isDeliveriesError: deliveriesQuery.isError,
    retryDeliveries: () => void deliveriesQuery.refetch(),
    deliveriesPage,
    setDeliveriesPage,
    deliveryFilter,
    setDeliveryFilter: (next: IntegrationDeliveryFilter) => {
      setDeliveryFilterState(next);
      setDeliveriesPage(1);
    },
    isLogOpen,
    toggleLog: () => setIsLogOpen((open) => !open),
    githubApp,
    gitlabApp,
    cancel,
    continuingId,
    continueSetup,
    openConnect,
    reconnect,
    configureTarget,
    disconnect,
    manage,
  };
};
