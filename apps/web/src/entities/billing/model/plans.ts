import type { WorkspacePlan } from '@/entities/workspace';

/**
 * Plans are defined on the frontend (previously served from `GET /billing/plans`).
 * Paddle price ids are the only environment-specific bit, so they are read from
 * public env vars; everything else — copy, limits, the feature matrix — lives here.
 */

/** Plans sold from the cloud catalogue; `community` is the self-hosted plan and has no tier. */
type CatalogPlan = Exclude<WorkspacePlan, 'community'>;

const paddlePriceId = (plan: Exclude<CatalogPlan, 'free'>): string | null => {
  const env: Record<Exclude<CatalogPlan, 'free'>, string | undefined> = {
    premium: process.env.NEXT_PUBLIC_PADDLE_PRICE_ID_PREMIUM,
    business: process.env.NEXT_PUBLIC_PADDLE_PRICE_ID_BUSINESS,
    enterprise: process.env.NEXT_PUBLIC_PADDLE_PRICE_ID_ENTERPRISE,
  };
  return env[plan] || null;
};

export interface PlanTier {
  plan: CatalogPlan;
  name: string;
  /** USD per month. */
  priceMonthly: number;
  description: string;
  badge?: string;
  highlight?: boolean;
  paddlePriceId: string | null;
  /**
   * Usage limits used by the dashboard. `null` means unlimited. Limits are not
   * yet enforced on the backend — for now they only drive the frontend usage
   * meter and the comparison table.
   */
  limits: {
    monitors: number | null;
  };
}

export const PLAN_TIERS: PlanTier[] = [
  {
    plan: 'free',
    name: 'Free',
    priceMonthly: 0,
    description: 'For personal projects and getting started.',
    paddlePriceId: null,
    limits: { monitors: 5 },
  },
  {
    plan: 'premium',
    name: 'Premium',
    priceMonthly: 10,
    description: 'For growing teams and serious projects.',
    badge: 'Most popular',
    highlight: true,
    paddlePriceId: paddlePriceId('premium'),
    limits: { monitors: 50 },
  },
  {
    plan: 'business',
    name: 'Business',
    priceMonthly: 30,
    description: 'For businesses that need advanced monitoring.',
    paddlePriceId: paddlePriceId('business'),
    limits: { monitors: 200 },
  },
  {
    plan: 'enterprise',
    name: 'Enterprise',
    priceMonthly: 100,
    description: 'For mission-critical infrastructure at scale.',
    paddlePriceId: paddlePriceId('enterprise'),
    limits: { monitors: null },
  },
];

export const getPlanTier = (plan: WorkspacePlan): PlanTier =>
  PLAN_TIERS.find((tier) => tier.plan === plan) ?? PLAN_TIERS[0];

/** A cell value in the comparison matrix: `true`/`false` for a flag, or text for a quota. */
export type FeatureValue = boolean | string;

export interface FeatureRow {
  label: string;
  values: Record<CatalogPlan, FeatureValue>;
}

export interface FeatureGroup {
  name: string;
  rows: FeatureRow[];
}

/**
 * Single source of truth for what each plan includes. Drives both the
 * "your plan" feature list and the full comparison table.
 */
export const PLAN_FEATURE_GROUPS: FeatureGroup[] = [
  {
    name: 'Monitoring',
    rows: [
      { label: 'Monitors', values: { free: '5', premium: '50', business: '200', enterprise: 'Unlimited' } },
      { label: 'Check frequency', values: { free: '5 min', premium: '1 min', business: '30 sec', enterprise: '30 sec' } },
      { label: 'Data history', values: { free: '30 days', premium: '90 days', business: '1 year', enterprise: 'Unlimited' } },
      { label: 'SSL certificate monitoring', values: { free: true, premium: true, business: true, enterprise: true } },
      { label: 'Heartbeat monitoring', values: { free: false, premium: true, business: true, enterprise: true } },
      { label: 'Response time & performance metrics', values: { free: false, premium: true, business: true, enterprise: true } },
      { label: 'Multi-region monitoring', values: { free: false, premium: false, business: true, enterprise: true } },
    ],
  },
  {
    name: 'Notifications',
    rows: [
      { label: 'Email notifications', values: { free: true, premium: true, business: true, enterprise: true } },
      { label: 'Team chat (Slack, Teams, Google Chat, Mattermost & more) & webhooks', values: { free: false, premium: true, business: true, enterprise: true } },
      { label: 'SMS & phone call alerts', values: { free: false, premium: false, business: true, enterprise: true } },
    ],
  },
  {
    name: 'Status pages',
    rows: [
      { label: 'Public status page', values: { free: false, premium: true, business: true, enterprise: true } },
      { label: 'Custom & branded pages', values: { free: false, premium: true, business: true, enterprise: true } },
      { label: 'Custom domains', values: { free: false, premium: false, business: true, enterprise: true } },
      { label: 'White-label (remove Statter branding)', values: { free: false, premium: false, business: false, enterprise: true } },
    ],
  },
  {
    name: 'Team & data',
    rows: [
      { label: 'Team members', values: { free: '1', premium: 'Up to 5', business: 'Unlimited', enterprise: 'Unlimited' } },
      { label: 'API access', values: { free: false, premium: false, business: true, enterprise: true } },
      { label: 'Advanced analytics & SLA reports', values: { free: false, premium: false, business: true, enterprise: true } },
      { label: 'Uptime SLA guarantee', values: { free: false, premium: false, business: false, enterprise: true } },
    ],
  },
  {
    name: 'Support & security',
    rows: [
      { label: 'Support', values: { free: 'Community', premium: 'Priority', business: 'Priority', enterprise: '24/7 dedicated' } },
      { label: 'Advanced security (SSO, audit logs)', values: { free: false, premium: false, business: false, enterprise: true } },
      { label: 'Audit log', values: { free: false, premium: false, business: false, enterprise: true } },
      { label: 'Dedicated infrastructure', values: { free: false, premium: false, business: false, enterprise: true } },
      { label: 'On-premise deployment', values: { free: false, premium: false, business: false, enterprise: true } },
    ],
  },
];

/**
 * Included features for a single plan, as human-readable strings — quota rows
 * become "50 monitors", flag rows keep their label. Used on the current-plan card.
 */
export const getPlanFeatureList = (plan: WorkspacePlan): string[] => {
  if (plan === 'community') return [];

  const features: string[] = [];

  for (const group of PLAN_FEATURE_GROUPS) {
    for (const row of group.rows) {
      const value = row.values[plan];
      if (value === false) continue;
      if (typeof value === 'string') {
        features.push(`${value} — ${row.label.toLowerCase()}`);
      } else {
        features.push(row.label);
      }
    }
  }

  return features;
};
