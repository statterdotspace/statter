import type { WorkspacePlan } from '@/entities/workspace';

/**
 * Status page entitlements for a plan. Mirrors the API's capability matrix —
 * the dashboard reads it to disable controls the current plan cannot use.
 */
export interface StatusPageCapabilities {
  maxPages: number;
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

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'paused' | 'canceled';

export interface Subscription {
  plan: WorkspacePlan;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasPaymentMethod: boolean;
}
