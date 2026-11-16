import { WorkspacePlan } from '@statter/database';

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

/** Per-plan API key entitlements. See API_KEY_CAPABILITIES. */
export interface ApiKeyCapabilities {
  /** 0 means the plan cannot create API keys at all. */
  maxKeys: number;
  /** Upper bound for a key's requested lifetime, in days. */
  maxExpiryDays: number;
}

/** Per-plan multi-region entitlements. See MULTI_REGION_CAPABILITIES. */
export interface MultiRegionCapabilities {
  /** How many regions one monitor may be checked from. 1 = single region only. */
  maxRegions: number;
}

/** Per-plan heartbeat entitlements. See HEARTBEAT_CAPABILITIES. */
export interface HeartbeatCapabilities {
  /** False means the plan cannot create heartbeat monitors at all. */
  enabled: boolean;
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
