export type EscalationTargetVariant = 'notification' | 'on_call' | 'all_members';

/** One destination inside a tier. */
export interface EscalationTarget {
  variant: EscalationTargetVariant;
  /** Set when variant = notification. */
  notificationId?: string;
  /** Set when variant = on_call. */
  scheduleId?: string;
}

/**
 * A rung of the ladder. `delayMinutes` is measured from the previous tier, so
 * 0 → 5 → 15 pages the primary at once, the secondary five minutes later, and
 * the whole rotation fifteen minutes after that.
 */
export interface EscalationTier {
  order: number;
  delayMinutes: number;
  targets: EscalationTarget[];
}

export interface EscalationPolicy {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  /** Applied to incidents no routing rule named a policy for. */
  isDefault: boolean;
  tiers: EscalationTier[];
  /** Walk the chain again this many times if nobody ever acknowledges. */
  repeatTimes: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEscalationPolicyPayload {
  name: string;
  description?: string;
  isDefault?: boolean;
  tiers: EscalationTier[];
  repeatTimes?: number;
}

export type UpdateEscalationPolicyPayload = Partial<CreateEscalationPolicyPayload>;
