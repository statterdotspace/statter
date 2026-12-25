'use client';

import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  escalationPolicyApi,
  notificationRuleApi,
  notificationsApi,
  onCallScheduleApi,
} from '@/shared/api';
import { pluralize, useChannelsHref, useConfirmationPolicy } from '@/features/alerting';
import { buildSetupSteps } from './build-setup-steps';
import { isAlertingSection, type AlertingSection } from './sections';

const SECTION_STORAGE_KEY = 'statter:alerting-section';
const GUIDE_STORAGE_KEY = 'statter:alerting-guide';

const readStorage = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    // Private mode / blocked storage — the defaults are fine.
    return null;
  }
};

const writeStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore — persistence is a convenience, not a requirement.
  }
};

/**
 * Everything the alerting page composes: the four lists it is made of, the
 * section the user is on, and the setup guide — which steps are done, which
 * one needs attention next, and whether the guide is folded away.
 */
export const useAlertingPage = () => {
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(),
  });
  const rulesQuery = useQuery({
    queryKey: ['notification-rules'],
    queryFn: () => notificationRuleApi.list(),
  });
  const policiesQuery = useQuery({
    queryKey: ['escalation-policies'],
    queryFn: () => escalationPolicyApi.list(),
  });
  const schedulesQuery = useQuery({
    queryKey: ['on-call-schedules'],
    queryFn: () => onCallScheduleApi.list(),
  });
  const confirmation = useConfirmationPolicy();
  const channelsHref = useChannelsHref();

  const notifications = notificationsQuery.data ?? [];
  const rules = [...(rulesQuery.data ?? [])].sort((left, right) => left.order - right.order);
  const policies = policiesQuery.data ?? [];
  const schedules = schedulesQuery.data ?? [];

  const isLoading =
    notificationsQuery.isLoading ||
    rulesQuery.isLoading ||
    policiesQuery.isLoading ||
    schedulesQuery.isLoading ||
    confirmation.isLoading;

  const [section, setSection] = useState<AlertingSection>('overview');
  const [guidePreference, setGuidePreference] = useState<'open' | 'closed' | null>(null);

  useEffect(() => {
    const storedSection = readStorage(SECTION_STORAGE_KEY);
    if (isAlertingSection(storedSection)) setSection(storedSection);
    const storedGuide = readStorage(GUIDE_STORAGE_KEY);
    if (storedGuide === 'open' || storedGuide === 'closed') setGuidePreference(storedGuide);
  }, []);

  const changeSection = useCallback((next: AlertingSection) => {
    setSection(next);
    writeStorage(SECTION_STORAGE_KEY, next);
  }, []);

  const confirmationLabel = confirmation.isAutomatic
    ? 'Automatic'
    : `${pluralize(confirmation.example.needed, 'region')} must agree`;

  const steps = buildSetupSteps({
    notifications,
    rules,
    policies,
    schedules,
    confirmation: {
      label: confirmationLabel,
      isSingleRegionPlan: confirmation.isSingleRegionPlan,
    },
    channelsHref,
  });
  const doneCount = steps.filter((step) => step.state === 'done').length;
  const isComplete = doneCount === steps.length;
  const nextStepId = steps.find((step) => step.state !== 'done')?.id ?? null;

  // Unfolded until everything is set up, then out of the way — unless the user said otherwise.
  const guideOpen = guidePreference ? guidePreference === 'open' : !isComplete;
  const toggleGuide = () => {
    const next = guideOpen ? 'closed' : 'open';
    setGuidePreference(next);
    writeStorage(GUIDE_STORAGE_KEY, next);
  };

  return {
    notifications,
    rules,
    policies,
    schedules,
    isLoading,
    section,
    changeSection,
    counts: {
      rules: rules.length,
      policies: policies.length,
      rotations: schedules.length,
    },
    guide: {
      steps,
      doneCount,
      total: steps.length,
      isComplete,
      nextStepId,
      open: guideOpen,
      toggle: toggleGuide,
    },
    confirmation: {
      /** "2 regions" — how many must agree on the widest monitor the plan allows. */
      needed: pluralize(confirmation.example.needed, 'region'),
    },
  };
};
