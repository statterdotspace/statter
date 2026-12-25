'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ChevronUp, Maximize2, Minimize2, Plus, Workflow } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { cn } from '@/shared/lib/utils';
import { ConfirmationPolicyCard } from '../../confirmation-policy/ui/confirmation-policy-card';
import { EscalationPoliciesCard } from '../../escalation-policies/ui/escalation-policies-card';
import { NotificationRulesCard } from '../../notification-rules/ui/notification-rules-card';
import { OnCallSchedulesCard } from '../../on-call/ui/on-call-schedules-card';
import { useNotificationRules } from '../../notification-rules/model/use-notification-rules';
import { alertingRowId } from '../model/row-id';
import { AlertingFlow } from './alerting-flow';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface AlertingBoardProps {
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
}

type Section = 'rules' | 'policies' | 'rotations' | 'confirmation';
type FlowState = 'open' | 'hidden' | 'expanded';

const SECTION_STORAGE_KEY = 'statter:alerting-section';
const FLOW_STORAGE_KEY = 'statter:alerting-flow';

const SECTIONS: Section[] = ['rules', 'policies', 'rotations', 'confirmation'];

const isSection = (value: unknown): value is Section =>
  typeof value === 'string' && (SECTIONS as string[]).includes(value);

const AlertingBoard = ({ notifications, policies, schedules }: AlertingBoardProps) => {
  const { rules, isLoading } = useNotificationRules();
  const router = useRouter();
  const params = useParams<{ workspaceSlug: string }>();

  const [section, setSection] = useState<Section>('rules');
  const [flow, setFlow] = useState<FlowState>('open');
  const [fitSignal, setFitSignal] = useState(0);

  useEffect(() => {
    try {
      const storedSection = localStorage.getItem(SECTION_STORAGE_KEY);
      if (isSection(storedSection)) setSection(storedSection);
      if (localStorage.getItem(FLOW_STORAGE_KEY) === 'hidden') setFlow('hidden');
    } catch {
      // Private mode / blocked storage — the defaults are fine.
    }
  }, []);

  const changeSection = useCallback((next: Section) => {
    setSection(next);
    try {
      localStorage.setItem(SECTION_STORAGE_KEY, next);
    } catch {
      // Ignore — persistence is a convenience, not a requirement.
    }
  }, []);

  const changeFlow = useCallback((next: FlowState) => {
    setFlow(next);
    setFitSignal((value) => value + 1);
    try {
      localStorage.setItem(FLOW_STORAGE_KEY, next === 'hidden' ? 'hidden' : 'open');
    } catch {
      // Ignore — persistence is a convenience, not a requirement.
    }
  }, []);

  useEffect(() => {
    if (flow !== 'expanded') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') changeFlow('open');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flow, changeFlow]);

  useEffect(() => {
    const onResize = () => setFitSignal((value) => value + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const focusRow = useCallback((elementId: string) => {
    window.setTimeout(() => {
      const row = document.getElementById(elementId);
      if (!row) return;
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.setAttribute('data-focused', '');
      window.setTimeout(() => row.removeAttribute('data-focused'), 1800);
    }, 120);
  }, []);

  const onNodeSelect = useCallback(
    (nodeId: string) => {
      if (nodeId.startsWith('rule-')) {
        if (flow === 'expanded') changeFlow('open');
        changeSection('rules');
        focusRow(alertingRowId('rule', nodeId.slice('rule-'.length)));
        return;
      }
      if (nodeId.startsWith('policy-')) {
        if (flow === 'expanded') changeFlow('open');
        changeSection('policies');
        focusRow(alertingRowId('policy', nodeId.slice('policy-'.length)));
        return;
      }
      if (nodeId.startsWith('channel-') && params?.workspaceSlug) {
        router.push(`/${params.workspaceSlug}/notifications`);
      }
    },
    [flow, changeFlow, changeSection, focusRow, params?.workspaceSlug, router]
  );

  const counts = useMemo(
    () => ({
      rules: rules.length,
      policies: policies.length,
      rotations: schedules.length,
    }),
    [rules.length, policies.length, schedules.length]
  );

  const expanded = flow === 'expanded';

  const canvas = isLoading ? (
    <div className="size-full animate-pulse bg-muted" />
  ) : rules.length === 0 ? (
    <div className="flex size-full items-center justify-center px-6">
      <Empty className="border-none bg-transparent">
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={Workflow} />
          </EmptyMedia>
          <EmptyTitle>Nothing is routed yet</EmptyTitle>
          <EmptyDescription>
            Every incident reaches all enabled channels. Add a routing rule and the path it takes
            appears here.
          </EmptyDescription>
        </EmptyHeader>
        <Button variant="outline" className="mt-2" onClick={() => changeSection('rules')}>
          <Plus />
          Set up routing rules
        </Button>
      </Empty>
    </div>
  ) : (
    <AlertingFlow
      rules={rules}
      policies={policies}
      notifications={notifications}
      schedules={schedules}
      fitSignal={fitSignal}
      onNodeSelect={onNodeSelect}
    />
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {flow !== 'hidden' ? (
        <section
          aria-label="Alerting flow"
          className={cn(
            'relative shrink-0 border-b border-border',
            expanded
              ? 'absolute inset-0 z-20 border-b-0 bg-background'
              : 'h-[clamp(15rem,36vh,26rem)]'
          )}
        >
          {canvas}

          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-lg border border-border bg-card/90 p-1 shadow-sm backdrop-blur">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={expanded ? 'Shrink the flow' : 'Expand the flow'}
                    onClick={() => changeFlow(expanded ? 'open' : 'expanded')}
                  />
                }
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </TooltipTrigger>
              <TooltipContent>{expanded ? 'Back to editing' : 'Expand the flow'}</TooltipContent>
            </Tooltip>
            {!expanded ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Hide the flow"
                      onClick={() => changeFlow('hidden')}
                    />
                  }
                >
                  <ChevronUp />
                </TooltipTrigger>
                <TooltipContent>Hide the flow</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        </section>
      ) : null}

      <Tabs
        value={section}
        onValueChange={(value) => changeSection(value as Section)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <div className="shrink-0 border-b border-border bg-background">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-2">
            <TabsList variant="line" className="max-w-full">
              <TabsTrigger value="rules" className="px-2">
                Routing rules
                <span className="text-xs text-muted-foreground tabular-nums">{counts.rules}</span>
              </TabsTrigger>
              <TabsTrigger value="policies" className="px-2">
                Escalation policies
                <span className="text-xs text-muted-foreground tabular-nums">
                  {counts.policies}
                </span>
              </TabsTrigger>
              <TabsTrigger value="rotations" className="px-2">
                On-call rotations
                <span className="text-xs text-muted-foreground tabular-nums">
                  {counts.rotations}
                </span>
              </TabsTrigger>
              <TabsTrigger value="confirmation" className="px-2">
                Failure confirmation
              </TabsTrigger>
            </TabsList>

            {flow === 'hidden' ? (
              <Button
                variant="outline"
                size="sm"
                className="ml-auto shrink-0"
                onClick={() => changeFlow('open')}
              >
                <Workflow />
                Show flow
              </Button>
            ) : null}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl px-6 py-5">
            <TabsContent value="rules">
              <NotificationRulesCard notifications={notifications} policies={policies} hideTitle />
            </TabsContent>
            <TabsContent value="policies">
              <EscalationPoliciesCard
                notifications={notifications}
                schedules={schedules}
                hideTitle
              />
            </TabsContent>
            <TabsContent value="rotations">
              <OnCallSchedulesCard hideTitle />
            </TabsContent>
            <TabsContent value="confirmation">
              <ConfirmationPolicyCard />
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  );
};

export { AlertingBoard };
