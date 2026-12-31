'use client';

import { Workflow } from 'lucide-react';
import {
  ConfirmationPolicyCard,
  EscalationPoliciesCard,
  NotificationRulesCard,
  OnCallSchedulesCard,
} from '@/features/alerting';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { useAlertingPage } from '../model/use-alerting-page';
import { ALERTING_SECTIONS, type AlertingSection } from '../model/sections';
import { AlertingSetupGuide } from './alerting-setup-guide';
import { IncidentSimulator } from './incident-simulator';
import { RoutingMap } from './routing-map';

const OverviewSkeleton = () => (
  <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading">
    <Skeleton className="h-48 w-full rounded-lg" />
    <Skeleton className="h-72 w-full rounded-lg" />
  </div>
);

/**
 * The alerting page: an overview that explains the path an incident takes and
 * shows what the current setup does with one, then one tab per step.
 */
const AlertingPage = () => {
  const page = useAlertingPage();

  const countFor = (section: AlertingSection): number | null =>
    section === 'rules'
      ? page.counts.rules
      : section === 'policies'
        ? page.counts.policies
        : section === 'rotations'
          ? page.counts.rotations
          : null;

  return (
    <Tabs
      value={page.section}
      onValueChange={(value) => page.changeSection(value as AlertingSection)}
      className="flex min-h-0 flex-1 flex-col gap-0"
    >
      <div className="shrink-0 border-b border-border bg-background">
        <div className="mx-auto max-w-5xl overflow-x-auto px-6 py-2">
          <TabsList variant="line" aria-label="Alerting sections">
            {ALERTING_SECTIONS.map((section) => {
              const count = countFor(section.value);
              return (
                <TabsTrigger key={section.value} value={section.value} className="px-2">
                  {section.label}
                  {count !== null ? (
                    <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                  ) : null}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 py-5">
          <TabsContent value="overview" className="flex flex-col gap-5">
            {page.isLoading ? (
              <OverviewSkeleton />
            ) : (
              <>
                <AlertingSetupGuide
                  {...page.guide}
                  onToggle={page.guide.toggle}
                  onOpenSection={page.changeSection}
                />
                <IncidentSimulator
                  rules={page.rules}
                  notifications={page.notifications}
                  policies={page.policies}
                  schedules={page.schedules}
                  confirmation={page.confirmation.needed}
                />
                {page.rules.length ? (
                  <RoutingMap
                    rules={page.rules}
                    policies={page.policies}
                    notifications={page.notifications}
                    schedules={page.schedules}
                    onOpenSection={page.changeSection}
                  />
                ) : (
                  <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border px-4 py-3 sm:flex-row sm:items-center">
                    <Workflow className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <p className="flex-1 text-sm text-muted-foreground">
                      Once you add notification rules, a map of where each kind of incident goes
                      appears here.
                    </p>
                    <Button variant="outline" size="sm" onClick={() => page.changeSection('rules')}>
                      Go to notification rules
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>
          <TabsContent value="rules">
            <NotificationRulesCard
              notifications={page.notifications}
              policies={page.policies}
              schedules={page.schedules}
            />
          </TabsContent>
          <TabsContent value="policies">
            <EscalationPoliciesCard
              notifications={page.notifications}
              schedules={page.schedules}
              rules={page.rules}
            />
          </TabsContent>
          <TabsContent value="rotations">
            <OnCallSchedulesCard policies={page.policies} />
          </TabsContent>
          <TabsContent value="confirmation">
            <ConfirmationPolicyCard />
          </TabsContent>
        </div>
      </div>
    </Tabs>
  );
};

export { AlertingPage };
