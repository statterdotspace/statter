'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { Fragment, useEffect, useState } from 'react';
import { ArrowRight, Workflow } from 'lucide-react';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { cn } from '@/shared/lib/utils';
import { EscalationPoliciesCard } from '../../escalation-policies/ui/escalation-policies-card';
import { NotificationRulesCard } from '../../notification-rules/ui/notification-rules-card';
import { OnCallSchedulesCard } from '../../on-call/ui/on-call-schedules-card';
import { useNotificationRules } from '../../notification-rules/model/use-notification-rules';
import { AlertingFlow } from './alerting-flow';
import { Button } from '@statter/ui/components';

interface AlertingBoardProps {
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
}

type Section = 'rules' | 'policies' | 'rotations';

const SECTION_STORAGE_KEY = 'statter:alerting-section';

const SECTION_TABS: { value: Section; label: string }[] = [
  { value: 'rules', label: 'Routing rules' },
  { value: 'policies', label: 'Escalation policies' },
  { value: 'rotations', label: 'On-call rotations' },
];

/**
 * The three editors, chained by arrows to mirror the path an incident takes:
 * a rule names a policy, and a policy tier names a rotation.
 */
const SectionTabs = ({
  section,
  onChange,
}: {
  section: Section;
  onChange: (section: Section) => void;
}) => (
  <div className="flex flex-wrap items-center gap-1">
    {SECTION_TABS.map((tab, index) => (
      <Fragment key={tab.value}>
        {index > 0 ? (
          <ArrowRight className="mx-0.5 size-4 shrink-0 text-neutral-400" aria-hidden />
        ) : null}
        <Button
          type="button"
          onClick={() => onChange(tab.value)}
          aria-current={section === tab.value ? 'page' : undefined}
          variant={section === tab.value ? 'default' : 'outline'}
        >
          {tab.label}
        </Button>
      </Fragment>
    ))}
  </div>
);

const AlertingBoard = ({ notifications, policies, schedules }: AlertingBoardProps) => {
  const { rules, isLoading } = useNotificationRules();
  const [section, setSection] = useState<Section>('rules');

  // Remember the last opened editor per browser.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(SECTION_STORAGE_KEY);
      if (stored === 'rules' || stored === 'policies' || stored === 'rotations') setSection(stored);
    } catch {
      // Private mode / blocked storage — the default section is fine.
    }
  }, []);

  const changeSection = (next: Section) => {
    setSection(next);
    try {
      localStorage.setItem(SECTION_STORAGE_KEY, next);
    } catch {
      // Ignore — persistence is a convenience, not a requirement.
    }
  };

  return (
    <section className="space-y-8">
      {/* The editors on top, one tab at a time. */}
      <div className="space-y-4">
        <SectionTabs section={section} onChange={changeSection} />

        {section === 'rules' ? (
          <NotificationRulesCard notifications={notifications} policies={policies} hideTitle />
        ) : null}
        {section === 'policies' ? (
          <EscalationPoliciesCard notifications={notifications} schedules={schedules} hideTitle />
        ) : null}
        {section === 'rotations' ? <OnCallSchedulesCard hideTitle /> : null}
      </div>

      {/* The flow graph below as the read-only overview of everything above. */}
      <div className="space-y-3">
        <div className="space-y-1">
          <h4 className="text-base font-semibold text-neutral-900">Alerting flow</h4>
          <p className="text-sm text-neutral-500">
            How an incident travels — matched by a routing rule, sent to its channels, then climbing
            an escalation policy until someone answers.
          </p>
        </div>

        {isLoading ? (
          <div className="h-[640px] w-full animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100" />
        ) : rules.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Workflow className="size-5" />
              </EmptyMedia>
              <EmptyTitle>No routing flow yet</EmptyTitle>
              <EmptyDescription>
                Add a routing rule above to see the notification flow here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <AlertingFlow
            rules={rules}
            policies={policies}
            notifications={notifications}
            schedules={schedules}
          />
        )}
      </div>
    </section>
  );
};

export { AlertingBoard };
