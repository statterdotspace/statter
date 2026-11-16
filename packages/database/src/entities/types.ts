import { IncidentSeverity } from './enums';

/**
 * One link of a certificate chain, leaf first. Mirrors the payload the worker
 * reports; kept here so the database package stays dependency-free.
 */
export interface SslChainLink {
  subject: string | null;
  issuer: string | null;
  validFrom: string | null;
  validTo: string | null;
  signatureAlgorithm: string | null;
  keyBits: number | null;
  fingerprint256: string | null;
  /** True for the self-issued link that terminates the chain. */
  isRoot: boolean;
}

/**
 * A window during which only sufficiently severe incidents may make noise.
 * A SEV-3 can respect someone's night while a SEV-1 always rings through,
 * which is the arrangement teams actually want.
 */
export interface QuietHours {
  enabled: boolean;
  /** Local time-of-day the quiet window opens, `HH:mm`. */
  start: string;
  /** Local time-of-day it closes, `HH:mm`. May wrap past midnight. */
  end: string;
  /** IANA timezone the window is evaluated in. */
  timezone: string;
  /** Severities at or above this still ring through. */
  minSeverity: IncidentSeverity;
}

/** Whether a workspace list renders as roomy cards or a compact table. */
export type ListViewMode = 'cards' | 'rows';

/**
 * A member's saved display choices for one workspace list (monitors, and later
 * others). `displayProperties` hold opaque property keys the web layer knows how
 * to draw; kept as bare strings so the database package stays free of UI concepts.
 */
export interface ListDisplayPreferences {
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  viewMode: ListViewMode;
  displayProperties: string[];
}

/**
 * Per-member, per-workspace UI preferences. Each list that gains a Display panel
 * adds its own slice here; absent slices fall back to the web layer's defaults.
 */
export interface WorkspacePreferences {
  monitorsDisplay?: ListDisplayPreferences;
}

/** A ceiling on a response-time percentile, enforced like an outage. */
export interface LatencyBudgetConfig {
  enabled: boolean;
  percentile: 50 | 75 | 90 | 95 | 99;
  thresholdMs: number;
  /** Consecutive breaching checks before an incident opens. */
  forConsecutiveChecks: number;
}

/**
 * Workspace-wide alerting policy. Today it carries only the multi-region
 * confirmation rule; further workspace-level alerting knobs belong here rather
 * than as a new column each.
 */
export interface WorkspaceAlertingSettings {
  /**
   * How many regions must independently confirm a monitor is down before an
   * incident opens. `null` means "decide from the monitor": a single-region
   * monitor needs one confirmation, a monitor watched from two or more regions
   * needs two. Always clamped to the monitor's own region count.
   */
  requiredRegionConfirmations: number | null;
}
