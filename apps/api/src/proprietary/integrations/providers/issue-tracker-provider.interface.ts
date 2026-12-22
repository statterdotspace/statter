// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  IntegrationAuthVariant,
  IntegrationConnectionSettings,
  IntegrationProvider,
} from '@statter/database';

export interface IntegrationCredentials {
  appId?: string;
  slug?: string;
  clientId?: string;
  clientSecret?: string;
  privateKey?: string;
  v?: number;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface ProviderContext {
  connectionId?: string;
  workspaceId?: string;
  externalAccountId?: string | null;
  baseUrl: string | null;
  credentials: IntegrationCredentials;
  settings: IntegrationConnectionSettings;
}

export interface ConnectionIdentity {
  accountName: string;
  botUserId: string | null;
}

export interface ExternalContainer {
  id: string;
  name: string;
  isPrivate: boolean | null;
}

export interface ExternalOption {
  id: string;
  name: string;
}

export interface ExternalFieldOptions {
  labels: ExternalOption[];
}

export interface ExternalIssue {
  externalId: string;
  externalKey: string;
  externalUrl: string;
  state: 'open' | 'closed';
  assignee: string | null;
}

export interface ExternalIssueRef {
  externalId: string;
  externalKey: string;
}

export interface CreateIssueInput {
  title: string;
  body: string;
  labels: string[];
  priority: string | null;
}

export interface IIssueTrackerProvider {
  readonly provider: IntegrationProvider;
  readonly displayName: string;
  readonly authVariants: IntegrationAuthVariant[];
  readonly webhook: IInboundWebhookParser;

  testConnection(context: ProviderContext): Promise<ConnectionIdentity>;
  listContainers(context: ProviderContext, query?: string): Promise<ExternalContainer[]>;
  describeContainer(context: ProviderContext, containerId: string): Promise<ExternalContainer>;
  listFieldOptions(context: ProviderContext, containerId: string): Promise<ExternalFieldOptions>;
  createIssue(
    context: ProviderContext,
    containerId: string,
    input: CreateIssueInput
  ): Promise<ExternalIssue>;
  findIssueByMarker(
    context: ProviderContext,
    containerId: string,
    marker: string
  ): Promise<ExternalIssue | null>;
  addComment(context: ProviderContext, issue: ExternalIssueRef, body: string): Promise<void>;
  closeIssue(context: ProviderContext, issue: ExternalIssueRef): Promise<ExternalIssue>;
  getIssueState(context: ProviderContext, issue: ExternalIssueRef): Promise<ExternalIssue>;
  registerWebhook?(
    context: ProviderContext,
    containerId: string,
    url: string,
    secret: string
  ): Promise<string | null>;
  updateWebhook?(
    context: ProviderContext,
    containerId: string,
    hookId: string,
    url: string,
    secret: string
  ): Promise<void>;
  removeWebhook?(context: ProviderContext, containerId: string, hookId: string): Promise<void>;
}

export interface InboundWebhookRequest {
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, unknown>;
  rawBody: Buffer;
  body: unknown;
}

export type InboundIssueEvent =
  | {
      variant: 'installation_changed';
      action: 'deleted' | 'suspended' | 'unsuspended';
      installationId: string;
      actorId: null;
      actorName: null;
    }
  | {
      variant: 'issue_state_changed';
      externalId: string;
      state: 'open' | 'closed';
      actorId: string | null;
      actorName: string | null;
      occurredAt: Date | null;
    }
  | {
      variant: 'issue_assigned';
      externalId: string;
      assignee: string | null;
      actorId: string | null;
      actorName: string | null;
      occurredAt: Date | null;
    };

export interface IInboundWebhookParser {
  verify(request: InboundWebhookRequest, secret: string): boolean;
  getDeliveryId(request: InboundWebhookRequest): string | null;
  parse(request: InboundWebhookRequest): InboundIssueEvent | null;
}
