// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationConnectionOrm, IntegrationConnectionStatus } from '@statter/database';
import { IntegrationCapabilities } from '../../../billing/types';
import { isCloudBaseUrl } from './integration-hosts';

export const getConnectionIdsAllowedByPlan = (
  connections: Pick<IntegrationConnectionOrm, 'id' | 'provider' | 'baseUrl' | 'status'>[],
  capabilities: IntegrationCapabilities
): Set<string> => {
  const allowed = new Set<string>();
  for (const connection of connections) {
    if (connection.status === IntegrationConnectionStatus.PENDING_SETUP) continue;
    if (allowed.size >= capabilities.maxConnections) break;
    if (capabilities.selfHosted || isCloudBaseUrl(connection.provider, connection.baseUrl)) {
      allowed.add(connection.id);
    }
  }
  return allowed;
};
