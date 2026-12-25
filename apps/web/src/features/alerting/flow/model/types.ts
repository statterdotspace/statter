import type { NotificationChannel } from '@/entities/notification';

/** A single coloured condition chip rendered inside a rule node. */
export interface ConditionChip {
  label: string;
  className: string;
}

export interface TriggerNodeData {
  /** How many routing rules the incident is matched against. */
  ruleCount: number;
  dimmed?: boolean;
  [key: string]: unknown;
}

export interface RuleNodeData {
  /** 1-based place in the evaluation order. */
  position: number;
  name: string;
  chips: ConditionChip[];
  enabled: boolean;
  /** A rule with no conditions — the last-resort destination. */
  isCatchAll: boolean;
  /** Keeps matching later rules instead of stopping (fan-out). */
  continueEvaluating: boolean;
  /** Whether a fall-through arrow leaves the bottom (not the last rule). */
  hasFallThrough: boolean;
  destinationCount: number;
  dimmed?: boolean;
  [key: string]: unknown;
}

export interface ChannelNodeData {
  name: string;
  channel: NotificationChannel;
  /** The destination no longer exists but a rule still points at it. */
  missing: boolean;
  /** The implicit "no rule matched → every enabled channel" step. */
  fallback?: boolean;
  /** Second line under the name. */
  caption: string;
  dimmed?: boolean;
  [key: string]: unknown;
}

export interface PolicyTierView {
  order: number;
  /** Minutes after the incident opened — the tier delays added up. */
  offsetMinutes: number;
  targets: string[];
}

export interface PolicyNodeData {
  name: string;
  isDefault: boolean;
  repeatTimes: number;
  tiers: PolicyTierView[];
  dimmed?: boolean;
  [key: string]: unknown;
}
