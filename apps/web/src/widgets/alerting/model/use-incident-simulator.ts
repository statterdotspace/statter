'use client';

import { useState } from 'react';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import type { SampleIncident } from '@/features/alerting';
import { simulateIncident } from './simulate-incident';

interface UseIncidentSimulatorParams {
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
  confirmation: string;
}

/**
 * "What happens if a production API goes down?" — a sample incident the user
 * tweaks, and the timeline the current configuration produces for it. Tags
 * offered are the ones rules actually look at; any other tag changes nothing.
 */
export const useIncidentSimulator = ({
  rules,
  notifications,
  policies,
  schedules,
  confirmation,
}: UseIncidentSimulatorParams) => {
  const [sample, setSample] = useState<SampleIncident>({
    severity: 'sev1',
    trigger: 'availability',
    environment: 'production',
    tags: [],
  });

  const patch = (values: Partial<SampleIncident>) =>
    setSample((current) => ({ ...current, ...values }));

  const tagOptions = [...new Set(rules.flatMap((rule) => rule.conditions.tags ?? []))].sort();

  const result = simulateIncident({
    sample,
    rules,
    notifications,
    policies,
    schedules,
    confirmation,
  });

  return { sample, patch, tagOptions, result };
};
