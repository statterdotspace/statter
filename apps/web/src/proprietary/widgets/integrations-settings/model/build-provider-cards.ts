// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  INTEGRATION_PROVIDERS,
  integrationConnectionStatusMeta,
  integrationDegradedStatusMeta,
  pluralize,
} from '@/proprietary/entities/integration';
import type {
  IntegrationCapabilities,
  IntegrationConnection,
  IntegrationProvider,
  IntegrationTarget,
} from '@/proprietary/entities/integration';
import type { StatusDotMeta } from '@/shared/ui/list-meta';

/** An active connection whose last call failed reads amber, not green. */
export const connectionStatusMeta = (connection: IntegrationConnection): StatusDotMeta =>
  connection.status === 'active' && connection.lastError
    ? integrationDegradedStatusMeta
    : integrationConnectionStatusMeta[connection.status];

export type ProviderCardState =
  | 'coming_soon'
  | 'locked'
  | 'available'
  | 'limit'
  | 'connected'
  | 'attention'
  | 'pending';

/** The card's one button. `disabledReason` explains a greyed-out Connect. */
export type ProviderCardAction =
  | { kind: 'connect'; label: string; disabledReason?: string }
  | { kind: 'open_connection'; label: string; connectionId: string; tone: 'default' | 'fix' }
  | { kind: 'none' };

export interface ProviderCard {
  provider: IntegrationProvider;
  state: ProviderCardState;
  status: StatusDotMeta | null;
  /** One line under the pitch: counts, or what is wrong. */
  summary: string | null;
  action: ProviderCardAction;
  /** "Connect another" next to Manage — only with room left in the plan. */
  canConnectAnother: boolean;
  /** The latest successful delivery over this tracker's connections; null before the first. */
  lastDeliveredAt: string | null;
}

/** ISO timestamps compare as strings. */
const latest = (connections: IntegrationConnection[]): string | null =>
  connections.reduce<string | null>(
    (max, connection) =>
      connection.lastDeliveredAt && (!max || connection.lastDeliveredAt > max)
        ? connection.lastDeliveredAt
        : max,
    null
  );

interface BuildProviderCardsParams {
  connections: IntegrationConnection[];
  targets: IntegrationTarget[];
  capabilities: IntegrationCapabilities | null;
}

/**
 * One card per tracker. A tracker with connections shows the most urgent one:
 * a broken connection beats an unfinished setup, which beats a healthy one.
 */
export const buildProviderCards = ({
  connections,
  targets,
  capabilities,
}: BuildProviderCardsParams): ProviderCard[] => {
  const hasAccess = (capabilities?.maxConnections ?? 0) > 0;
  const isQuotaReached = capabilities ? capabilities.used >= capabilities.maxConnections : false;
  const limitReason = capabilities
    ? `All ${pluralize(capabilities.maxConnections, 'connection')} of your plan are in use — disconnect one first.`
    : undefined;

  return INTEGRATION_PROVIDERS.map((provider): ProviderCard => {
    const isAvailable = capabilities?.availableProviders.includes(provider) ?? false;
    if (!isAvailable) {
      return {
        provider,
        state: 'coming_soon',
        status: null,
        summary: null,
        action: { kind: 'none' },
        canConnectAnother: false,
        lastDeliveredAt: null,
      };
    }
    if (!hasAccess) {
      return {
        provider,
        state: 'locked',
        status: null,
        summary: null,
        action: { kind: 'none' },
        canConnectAnother: false,
        lastDeliveredAt: null,
      };
    }

    const own = connections.filter((connection) => connection.provider === provider);
    if (own.length === 0) {
      return {
        provider,
        state: isQuotaReached ? 'limit' : 'available',
        status: null,
        summary: null,
        action: {
          kind: 'connect',
          label: 'Connect',
          disabledReason: isQuotaReached ? limitReason : undefined,
        },
        canConnectAnother: false,
        lastDeliveredAt: null,
      };
    }

    const canConnectAnother = !isQuotaReached;
    const broken = own.find((connection) => connection.status === 'needs_reauth');
    if (broken) {
      return {
        provider,
        state: 'attention',
        status: integrationConnectionStatusMeta.needs_reauth,
        summary:
          broken.lastError ?? `${broken.name} stopped filing issues until it is reconnected.`,
        action: {
          kind: 'open_connection',
          label: 'Fix connection',
          connectionId: broken.id,
          tone: 'fix',
        },
        canConnectAnother,
        lastDeliveredAt: latest(own),
      };
    }

    const set = own.filter((connection) => connection.status !== 'pending_setup');
    const pending = own.find((connection) => connection.status === 'pending_setup');
    if (set.length === 0 && pending) {
      return {
        provider,
        state: 'pending',
        status: integrationConnectionStatusMeta.pending_setup,
        summary: 'Started, but not authorized yet.',
        action: {
          kind: 'open_connection',
          label: 'Finish setup',
          connectionId: pending.id,
          tone: 'fix',
        },
        canConnectAnother,
        lastDeliveredAt: latest(own),
      };
    }

    const ids = new Set(set.map((connection) => connection.id));
    const targetCount = targets.filter((target) => ids.has(target.connectionId)).length;
    const degraded = set.find((connection) => connection.lastError);
    const allSuspended = set.every((connection) => connection.status === 'suspended');
    const counts = `${pluralize(set.length, 'connection')} · ${pluralize(targetCount, 'target')}`;

    return {
      provider,
      state: allSuspended ? 'attention' : 'connected',
      status: allSuspended
        ? integrationConnectionStatusMeta.suspended
        : degraded
          ? integrationDegradedStatusMeta
          : integrationConnectionStatusMeta.active,
      summary: degraded?.lastError ? `${counts} · ${degraded.lastError}` : counts,
      action: {
        kind: 'open_connection',
        label: 'Manage',
        connectionId: (degraded ?? set[0]!).id,
        tone: 'default',
      },
      canConnectAnother,
      lastDeliveredAt: latest(set),
    };
  });
};
