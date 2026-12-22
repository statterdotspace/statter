// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { IntegrationConnectionOrm } from '@statter/database';

export const INTEGRATION_TARGET_CREATED_EVENT = 'integration.target.created';
export const INTEGRATION_TARGETS_REMOVED_EVENT = 'integration.targets.removed';
export const INTEGRATION_WEBHOOK_SECRET_ROTATED_EVENT = 'integration.webhook-secret.rotated';

export interface IntegrationTargetCreatedEvent {
  workspaceId: string;
  connectionId: string;
  targetId: string;
}

export interface IntegrationTargetsRemovedEvent {
  workspaceId: string;
  connectionId: string;
  hooks: { containerId: string; hookId: string }[];
  connection?: IntegrationConnectionOrm;
}

export interface IntegrationWebhookSecretRotatedEvent {
  workspaceId: string;
  connectionId: string;
}
