import { WorkspacePlan } from '@statter/database';

/**
 * What a workspace is entitled to. Cloud workspaces use their `WorkspacePlan`;
 * a self-hosted instance without an active license is `community`, and with one
 * it resolves to `WorkspacePlan.ENTERPRISE`.
 */
export type EntitlementTier = WorkspacePlan | 'community';

export const COMMUNITY_TIER = 'community' as const;

export interface PlanLimits {
  maxMembers: number;
  maxMonitors: number;
  minIntervalSeconds: number;
  /** Days of check/incident history the plan retains and may display. */
  historyDays: number;
}

/** Per-plan status page entitlements. See STATUS_PAGE_CAPABILITIES. */
export interface StatusPageCapabilities {
  /** 0 means the plan cannot create status pages at all. */
  maxPages: number;
  /** Upper bound for a page's `historyDays` setting. */
  maxHistoryDays: number;
  customDomain: boolean;
  passwordProtection: boolean;
  ipRestriction: boolean;
  customLogo: boolean;
  customColors: boolean;
  customCss: boolean;
  hideBranding: boolean;
  layoutPresets: boolean;
  themeToggle: boolean;
  componentGroups: boolean;
  embeds: boolean;
  emailSubscribers: boolean;
  slackSubscribers: boolean;
  telegramSubscribers: boolean;
  rssFeed: boolean;
}

export interface ApiKeyCapabilities {
  maxKeys: number;
  maxExpiryDays: number;
}

export interface MultiRegionCapabilities {
  maxRegions: number;
}

export interface HeartbeatCapabilities {
  enabled: boolean;
}

/** Per-plan notification channel entitlements. See NOTIFICATION_CHANNEL_CAPABILITIES. */
export interface NotificationChannelCapabilities {
  /** Whether team-chat destinations (Google Chat, Mattermost, …) may be connected. */
  chatChannels: boolean;
}

export interface IntegrationCapabilities {
  maxConnections: number;
  selfHosted: boolean;
}

export interface AuditLogCapabilities {
  enabled: boolean;
  retentionDays: number;
  export: boolean;
}

export interface BillingPlan {
  plan: WorkspacePlan;
  name: string;
  priceMonthly: number;
  currency: string;
  paddlePriceId: string | null;
  features: string[];
  limits: PlanLimits;
  statusPage: StatusPageCapabilities;
}
