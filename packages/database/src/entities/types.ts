import { IncidentSeverity } from './enums';

export interface SslChainLink {
  subject: string | null;
  issuer: string | null;
  validFrom: string | null;
  validTo: string | null;
  signatureAlgorithm: string | null;
  keyBits: number | null;
  fingerprint256: string | null;
  isRoot: boolean;
}

export interface QuietHours {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
  minSeverity: IncidentSeverity;
}

export type ListViewMode = 'cards' | 'rows';

export interface ListDisplayPreferences {
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  viewMode: ListViewMode;
  displayProperties: string[];
}

export interface WorkspacePreferences {
  monitorsDisplay?: ListDisplayPreferences;
  incidentsDisplay?: ListDisplayPreferences;
  maintenanceDisplay?: ListDisplayPreferences;
  membersDisplay?: ListDisplayPreferences;
}

export interface LatencyBudgetConfig {
  enabled: boolean;
  percentile: 50 | 75 | 90 | 95 | 99;
  thresholdMs: number;
  forConsecutiveChecks: number;
}

export interface WorkspaceAlertingSettings {
  requiredRegionConfirmations: number | null;
}

export const IntegrationAuthVariant = {
  GITHUB_APP: 'github_app',
  OAUTH_APP: 'oauth_app',
} as const;

export type IntegrationAuthVariant =
  (typeof IntegrationAuthVariant)[keyof typeof IntegrationAuthVariant];

export interface IntegrationConnectionSettings {
  authVariant?: IntegrationAuthVariant;
  org?: string | null;
  appSlug?: string;
  groups?: string[];
  botUserId?: string | null;
  suspendedFrom?: 'active' | 'needs_reauth';
}

export type IntegrationOnResolve = 'comment' | 'close';

export interface IntegrationTargetConfig {
  severityMapping?: Partial<Record<IncidentSeverity, string>>;
  labels?: string[];
  syncComments: boolean;
  onResolve: IntegrationOnResolve;
  reuseOpenIssueForMonitor: boolean;
  includeErrorDetails: boolean;
  webhookId?: string | null;
}

export interface IntegrationDeliveryPayload {
  title?: string;
  body: string;
  labels?: string[];
  priority?: string | null;
  monitorId?: string;
  marker?: string;
  close?: boolean;
  origin?: 'auto' | 'manual';
  createdById?: string | null;
  reopenBody?: string;
  commentPosted?: boolean;
  reuseCommentPostedFor?: string | null;
}
