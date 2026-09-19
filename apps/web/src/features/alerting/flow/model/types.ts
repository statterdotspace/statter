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
  order: number;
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
  dimmed?: boolean;
  [key: string]: unknown;
}

export interface PolicyTierView {
  order: number;
  delayMinutes: number;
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
