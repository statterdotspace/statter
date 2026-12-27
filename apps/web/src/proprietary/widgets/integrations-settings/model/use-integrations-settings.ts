// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNowStrict } from 'date-fns';
import { toUserBadge } from '@/entities/user';
import { useDateFormatter } from '@/shared/lib/date';
import type { UserBadgeValue } from '@/shared/ui/list-meta';
import { workspaceApi } from '@/shared/api';
import { canWriteWorkspace } from '@/entities/workspace';
import {
  useAllIntegrationTargets,
  useIntegrationCapabilities,
  useIntegrationRoutingRules,
  useIntegrations,
} from '@/proprietary/entities/integration';
import type {
  IntegrationConnection,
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
import {
  buildIntegrationSteps,
  nextIntegrationStep,
  type IntegrationStepAction,
} from './build-integration-steps';
import { buildProviderCards } from './build-provider-cards';

const relative = (value: string) => formatDistanceToNowStrict(new Date(value), { addSuffix: true });

export const connectionAnchor = (connectionId: string) => `integration-${connectionId}`;

const CATALOG_ANCHOR = 'integration-catalog';

const scrollTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export const useIntegrationsSettings = () => {
  const router = useRouter();
  const formatter = useDateFormatter();
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const [isGuideOpen, setIsGuideOpen] = useState<boolean | null>(null);

  const connectionsQuery = useIntegrations();
  const capabilitiesQuery = useIntegrationCapabilities();
  const targetsQuery = useAllIntegrationTargets();
  const rulesQuery = useIntegrationRoutingRules();
  /** Same list (and cache) the on-call picker reads; it carries emails and the caller's role. */
  const membersQuery = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
    staleTime: 5 * 60 * 1000,
  });

  const githubApp = useConnectGithubApp();
  const gitlabApp = useConnectGitlabApp();
  const cancel = useCancelIntegrationSetup();
  const configureTarget = useConfigureIntegrationTarget();
  const disconnect = useDisconnectIntegration();
  const manage = useManageIntegration();
  const returned = useIntegrationReturn();

  const connections = connectionsQuery.data ?? [];
  const targets = targetsQuery.data ?? [];
  const rules = rulesQuery.data ?? [];
  const capabilities = capabilitiesQuery.data ?? null;
  const hasAccess = (capabilities?.maxConnections ?? 0) > 0;
  const isQuotaReached = capabilities ? capabilities.used >= capabilities.maxConnections : false;

  const targetsByConnection = new Map<string, IntegrationTarget[]>();
  for (const target of targets) {
    const list = targetsByConnection.get(target.connectionId) ?? [];
    list.push(target);
    targetsByConnection.set(target.connectionId, list);
  }

  const connectionsById = new Map<string, IntegrationConnection>(
    connections.map((connection) => [connection.id, connection])
  );

  const canWrite = membersQuery.data
    ? canWriteWorkspace(membersQuery.data.meta.currentUserRole)
    : true;

  const connectedBy = (connection: IntegrationConnection): UserBadgeValue | null => {
    if (!connection.createdById) return null;
    const member = membersQuery.data?.data.find((entry) => entry.userId === connection.createdById);
    return member
      ? toUserBadge({ id: connection.createdById, email: member.email })
      : membersQuery.data
        ? {
            name: 'Former member',
            initials: '?',
            email: 'No longer in this workspace',
            avatarUrl: null,
          }
        : null;
  };

  const providerCards = buildProviderCards({ connections, targets, capabilities }).map((card) => ({
    ...card,
    lastDelivery: card.lastDeliveredAt
      ? {
          relative: relative(card.lastDeliveredAt),
          exact: formatter.dateTime(card.lastDeliveredAt),
        }
      : null,
  }));
  const steps = buildIntegrationSteps({ connections, targets, rules });
  const nextStep = nextIntegrationStep(steps);
  const isSetUp = steps.every((step) => step.state === 'done');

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

  const runStepAction = (action: IntegrationStepAction) => {
    switch (action.kind) {
      case 'connect':
        scrollTo(CATALOG_ANCHOR);
        return;
      case 'open_connection':
        scrollTo(connectionAnchor(action.connectionId));
        return;
      case 'add_target': {
        const connection = connectionsById.get(action.connectionId);
        if (connection) configureTarget.openForCreate(connection);
        return;
      }
      case 'routing_rules':
        router.push(`/${workspaceSlug}/alerting`);
    }
  };

  /** After a successful return, the connection the user just made — to offer its first target. */
  const returnedProvider =
    returned.notice?.kind === 'connected' ? (returned.notice.provider ?? 'any') : null;
  const justConnected = returnedProvider
    ? (connections.find(
        (connection) =>
          connection.status === 'active' &&
          (returnedProvider === 'any' || connection.provider === returnedProvider) &&
          !targetsByConnection.get(connection.id)?.length
      ) ?? null)
    : null;

  const disconnectTargets = disconnect.connection
    ? (targetsByConnection.get(disconnect.connection.id) ?? [])
    : [];
  const disconnectRuleCount = rules.filter((rule) =>
    disconnectTargets.some((target) => rule.integrationTargetIds.includes(target.id))
  ).length;

  return {
    workspaceSlug,
    catalogAnchor: CATALOG_ANCHOR,
    connections,
    targetsByConnection,
    rules,
    connectedBy,
    canWrite,
    providerCards,
    steps,
    nextStep,
    isSetUp,
    /** Open until everything is set up, unless the user toggled it. */
    isGuideOpen: isGuideOpen ?? !isSetUp,
    toggleGuide: () => setIsGuideOpen((open) => !(open ?? !isSetUp)),
    runStepAction,
    isLoading: connectionsQuery.isLoading || capabilitiesQuery.isLoading || targetsQuery.isLoading,
    isError: connectionsQuery.isError || capabilitiesQuery.isError,
    retry: () => {
      void connectionsQuery.refetch();
      void capabilitiesQuery.refetch();
      void targetsQuery.refetch();
    },
    capabilities,
    hasAccess,
    isQuotaReached,
    returnNotice: returned.notice,
    dismissReturnNotice: returned.dismiss,
    justConnected,
    addTargetToJustConnected: () => {
      if (!justConnected) return;
      returned.dismiss();
      configureTarget.openForCreate(justConnected);
    },
    githubApp,
    gitlabApp,
    cancel,
    continuingId: gitlabApp.reauthorizingId ?? githubApp.continuingId,
    continueSetup,
    openConnect,
    reconnect,
    configureTarget,
    disconnect,
    disconnectTargetCount: disconnectTargets.length,
    disconnectRuleCount,
    manage,
  };
};
