// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import type { NotificationRule } from '@/entities/notification-rule';
import {
  GITHUB_DEFAULT_URL,
  GITLAB_DEFAULT_URL,
  hostOfUrl,
  integrationProviderMeta,
  rulesForTarget,
} from '@/proprietary/entities/integration';
import type { IntegrationConnection, IntegrationTarget } from '@/proprietary/entities/integration';
import { useDateFormatter } from '@/shared/lib/date';
import type { UserBadgeValue } from '@/shared/ui/list-meta';
import { connectionStatusMeta } from './build-provider-cards';
import { describeTargetRow } from './describe-target-row';

const VARIANT_LABEL: Record<IntegrationConnection['authVariant'], string> = {
  github_app: 'GitHub App',
  oauth_app: 'OAuth application',
};

const relative = (value: string) => formatDistanceToNowStrict(new Date(value), { addSuffix: true });

/**
 * Everything a connection card renders, derived once: its state as a dot, the
 * facts about who and what it is connected as, the last error and the target
 * rows with their routing.
 */
export const useConnectionView = (
  connection: IntegrationConnection,
  targets: IntegrationTarget[],
  rules: NotificationRule[],
  connectedBy: UserBadgeValue | null
) => {
  const formatter = useDateFormatter();
  const meta = integrationProviderMeta[connection.provider];
  const isPending = connection.status === 'pending_setup';
  const defaultUrl = connection.provider === 'gitlab' ? GITLAB_DEFAULT_URL : GITHUB_DEFAULT_URL;

  const scope =
    connection.authVariant === 'github_app'
      ? 'Repositories the app is installed on'
      : connection.groups.length
        ? `Projects of ${connection.groups.join(', ')}`
        : 'Every project the account can access';

  return {
    providerName: meta.name,
    shortName: meta.shortName,
    status: connectionStatusMeta(connection),
    pulse: connection.status === 'needs_reauth' || isPending,
    isPending,
    needsReauth: connection.status === 'needs_reauth',
    isSuspended: connection.status === 'suspended',
    canRotateSecret: connection.authVariant === 'oauth_app',
    subtitle: [
      VARIANT_LABEL[connection.authVariant],
      connection.appSlug,
      hostOfUrl(connection.baseUrl ?? defaultUrl),
    ]
      .filter(Boolean)
      .join(' · '),
    facts: [
      { label: 'Account', value: connection.externalAccountName ?? 'Not reported yet' },
      { label: 'Scope', value: scope },
    ],
    connectedBy,
    lastDelivery: connection.lastDeliveredAt
      ? {
          relative: relative(connection.lastDeliveredAt),
          exact: formatter.dateTime(connection.lastDeliveredAt),
        }
      : null,
    connectedRelative: relative(connection.createdAt),
    connectedExact: formatter.dateTime(connection.createdAt),
    pendingHint:
      connection.authVariant === 'oauth_app'
        ? `Not authorized in ${meta.shortName} yet. Continue to finish, or cancel — unfinished setups are removed after an hour.`
        : 'The GitHub App is not created and installed yet. Continue to finish, or cancel — unfinished setups are removed after an hour.',
    error:
      connection.lastError && !isPending
        ? {
            message: connection.lastError,
            relative: connection.lastErrorAt ? relative(connection.lastErrorAt) : null,
            exact: connection.lastErrorAt
              ? formatter.dateTimeSeconds(connection.lastErrorAt)
              : null,
          }
        : null,
    targets: targets.map((target) => ({
      target,
      view: describeTargetRow(target, rulesForTarget(rules, target.id)),
    })),
  };
};

export type ConnectionView = ReturnType<typeof useConnectionView>;
