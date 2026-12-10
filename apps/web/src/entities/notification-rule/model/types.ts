import type { IncidentSeverity, IncidentTrigger } from '@/entities/incident';
import type { MonitorEnvironment } from '@/entities/monitor';

/**
 * Every condition is a whitelist, and an absent or empty one means "don't
 * care" — so a rule with no conditions at all is the catch-all.
 */
export interface NotificationRuleConditions {
  severities?: IncidentSeverity[];
  environments?: MonitorEnvironment[];
  tags?: string[];
  monitorIds?: string[];
  triggers?: IncidentTrigger[];
}

export interface NotificationRule {
  id: string;
  workspaceId: string;
  name: string;
  enabled: boolean;
  /** Lower runs first; the catch-all belongs at the bottom. */
  order: number;
  conditions: NotificationRuleConditions;
  notificationIds: string[];
  integrationTargetIds: string[];
  escalationPolicyId: string | null;
  /** Keep evaluating later rules after this one matched (fan-out). */
  continueEvaluating: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationRulePayload {
  name: string;
  enabled?: boolean;
  order?: number;
  conditions?: NotificationRuleConditions;
  notificationIds: string[];
  integrationTargetIds?: string[];
  escalationPolicyId?: string | null;
  continueEvaluating?: boolean;
}

export type UpdateNotificationRulePayload = Partial<CreateNotificationRulePayload>;
