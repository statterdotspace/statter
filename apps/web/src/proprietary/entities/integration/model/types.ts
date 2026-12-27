// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { IncidentSeverity } from '@/entities/incident';

export type IntegrationProvider = 'github' | 'gitlab' | 'jira' | 'linear';

export type IntegrationConnectionStatus = 'active' | 'needs_reauth' | 'suspended' | 'pending_setup';

export type IntegrationAuthVariant = 'github_app' | 'oauth_app';

export interface IntegrationConnection {
  id: string;
  workspaceId: string;
  provider: IntegrationProvider;
  name: string;
  status: IntegrationConnectionStatus;
  authVariant: IntegrationAuthVariant;
  appSlug: string | null;
  groups: string[];
  baseUrl: string | null;
  externalAccountName: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  createdById: string | null;
  /** When a delivery of this connection last succeeded; null before the first one. */
  lastDeliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GithubAppSetup {
  connectionId: string;
  url: string;
  manifest: Record<string, unknown> | null;
  state: string;
}

export interface StartGithubAppPayload {
  baseUrl?: string;
  org?: string;
}

export interface OauthAuthorization {
  connectionId: string;
  url: string;
}

export interface StartGitlabAppPayload {
  name?: string;
  baseUrl?: string;
  applicationId: string;
  applicationSecret: string;
  groups?: string[];
}

export interface WebhookSecret {
  webhookUrl: string;
  webhookSecret: string;
}

export interface IntegrationCapabilities {
  maxConnections: number;
  selfHosted: boolean;
  used: number;
  availableProviders: IntegrationProvider[];
  gitlabRedirectUri: string;
}

export interface IntegrationTestResult {
  ok: boolean;
  accountName: string | null;
  error: string | null;
}

export type IntegrationOnResolve = 'comment' | 'close';

export interface IntegrationTargetConfig {
  severityMapping: Partial<Record<IncidentSeverity, string>>;
  labels: string[];
  syncComments: boolean;
  onResolve: IntegrationOnResolve;
  reuseOpenIssueForMonitor: boolean;
  includeErrorDetails: boolean;
  webhookId?: string | null;
}

export interface IntegrationTarget {
  id: string;
  connectionId: string;
  provider: IntegrationProvider | null;
  name: string;
  containerId: string;
  containerName: string | null;
  config: IntegrationTargetConfig;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalOption {
  id: string;
  name: string;
}

export interface ExternalContainer extends ExternalOption {
  isPrivate: boolean | null;
}

export interface ExternalFieldOptions {
  labels: ExternalOption[];
}

export type IntegrationDeliveryFilter = 'all' | 'succeeded' | 'pending' | 'dead';

export type IntegrationDeliveryVariant = 'create_issue' | 'add_comment' | 'resolve_issue';
export type IntegrationDeliveryStatus = 'pending' | 'in_flight' | 'succeeded' | 'dead';

export interface IntegrationDelivery {
  id: string;
  connectionId: string;
  targetId: string | null;
  incidentId: string;
  variant: IntegrationDeliveryVariant;
  status: IntegrationDeliveryStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  lastStatusCode: number | null;
  externalRef: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface IncidentExternalIssue {
  id: string;
  incidentId: string;
  connectionId: string | null;
  targetId: string | null;
  targetName: string | null;
  provider: IntegrationProvider;
  externalKey: string;
  externalUrl: string;
  externalState: string | null;
  externalAssignee: string | null;
  origin: 'auto' | 'manual';
  lastSyncedAt: string | null;
  createdAt: string;
}

export interface CreateIntegrationTargetPayload {
  name?: string;
  containerId: string;
  containerName?: string;
  config: Partial<IntegrationTargetConfig>;
  enabled?: boolean;
  createRule?: boolean;
}

export interface UpdateIntegrationTargetPayload {
  name?: string;
  config?: Partial<IntegrationTargetConfig>;
  enabled?: boolean;
}
