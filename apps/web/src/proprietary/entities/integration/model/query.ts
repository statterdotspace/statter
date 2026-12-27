// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useQuery } from '@tanstack/react-query';
import { notificationRuleApi } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';
import type { IntegrationDeliveryFilter } from './types';

export const integrationKeys = {
  all: ['integrations'] as const,
  list: () => [...integrationKeys.all, 'list'] as const,
  capabilities: () => [...integrationKeys.all, 'capabilities'] as const,
  allTargets: () => [...integrationKeys.all, 'targets'] as const,
  containers: (integrationId: string, query: string) =>
    [...integrationKeys.all, integrationId, 'containers', query] as const,
  fields: (integrationId: string, containerId: string) =>
    [...integrationKeys.all, integrationId, 'fields', containerId] as const,
  deliveries: (connectionId: string, page: number, filter: IntegrationDeliveryFilter) =>
    [...integrationKeys.all, 'deliveries', connectionId, page, filter] as const,
  externalIssues: (incidentId: string) => ['incident-external-issues', incidentId] as const,
  /** Shared with the alerting page, which owns the rules. */
  routingRules: () => ['notification-rules'] as const,
};

export const useIntegrations = () =>
  useQuery({
    queryKey: integrationKeys.list(),
    queryFn: () => integrationApi.list(),
  });

export const useIntegrationCapabilities = () =>
  useQuery({
    queryKey: integrationKeys.capabilities(),
    queryFn: () => integrationApi.capabilities(),
    staleTime: 5 * 60 * 1000,
  });

export const useAllIntegrationTargets = () =>
  useQuery({
    queryKey: integrationKeys.allTargets(),
    queryFn: () => integrationApi.listAllTargets(),
  });

export const useIntegrationContainers = (integrationId: string | null, query: string) =>
  useQuery({
    queryKey: integrationKeys.containers(integrationId ?? '', query),
    queryFn: () => integrationApi.listContainers(integrationId!, query),
    enabled: Boolean(integrationId),
    staleTime: 60 * 1000,
  });

export const useIntegrationFieldOptions = (integrationId: string | null, containerId: string) =>
  useQuery({
    queryKey: integrationKeys.fields(integrationId ?? '', containerId),
    queryFn: () => integrationApi.listFieldOptions(integrationId!, containerId),
    enabled: Boolean(integrationId && containerId),
    staleTime: 60 * 1000,
  });

/** One connection's deliveries, newest first. */
export const useIntegrationDeliveries = (
  connectionId: string,
  page: number,
  filter: IntegrationDeliveryFilter
) =>
  useQuery({
    queryKey: integrationKeys.deliveries(connectionId, page, filter),
    queryFn: () =>
      integrationApi.deliveries({
        connectionId,
        page,
        perPage: 5,
        ...(filter === 'all' ? {} : { status: filter }),
      }),
  });

export const useIncidentExternalIssues = (incidentId: string) =>
  useQuery({
    queryKey: integrationKeys.externalIssues(incidentId),
    queryFn: () => integrationApi.listExternalIssues(incidentId),
  });

/** Routing rules, read-only — to tell which targets incidents actually reach. */
export const useIntegrationRoutingRules = () =>
  useQuery({
    queryKey: integrationKeys.routingRules(),
    queryFn: () => notificationRuleApi.list(),
  });
