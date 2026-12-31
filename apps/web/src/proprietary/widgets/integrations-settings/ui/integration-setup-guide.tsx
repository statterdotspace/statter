// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Filter,
  FolderGit2,
  Plug,
  Ticket,
  Zap,
} from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Progress } from '@statter/ui/components/progress';
import { EditorOnly } from '@/proprietary/features/integration';
import { cn } from '@/shared/lib/utils';
import type { IntegrationStep, IntegrationStepAction } from '../model/build-integration-steps';

interface IntegrationSetupGuideProps {
  steps: IntegrationStep[];
  nextStepId: IntegrationStep['id'] | null;
  isComplete: boolean;
  canWrite: boolean;
  open: boolean;
  onToggle: () => void;
  onAction: (action: IntegrationStepAction) => void;
}

const STEP_ICON = { connect: Plug, target: FolderGit2, route: Filter } as const;

const stateLabel: Record<IntegrationStep['state'], string> = {
  done: 'Set up',
  todo: 'Not set up',
  warning: 'Needs attention',
};

/**
 * "How it works" as the incident's own path — connect → target → route →
 * the issue is filed — with each step's state and the one thing to do next.
 * Folds into a single line once everything is in place.
 */
const IntegrationSetupGuide = ({
  steps,
  nextStepId,
  isComplete,
  canWrite,
  open,
  onToggle,
  onAction,
}: IntegrationSetupGuideProps) => {
  const doneCount = steps.filter((step) => step.state === 'done').length;

  return (
    <section
      aria-labelledby="integration-guide-title"
      className="overflow-hidden rounded-lg border border-border bg-card"
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 id="integration-guide-title" className="text-sm font-semibold text-foreground">
            {isComplete ? 'Incidents are filed into your tracker' : 'How issue trackers work'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isComplete
              ? 'Every step below is in place. Deliveries further down show what was sent.'
              : 'Three steps, left to right, and every matching incident gets its own issue.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex w-28 flex-col gap-1">
            <span className="text-xs text-muted-foreground tabular-nums">
              {doneCount} of {steps.length} set up
            </span>
            <Progress value={(doneCount / steps.length) * 100} aria-label="Setup progress" />
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls="integration-guide-steps"
          >
            {open ? <ChevronUp /> : <ChevronDown />}
            {open ? 'Hide' : 'Show steps'}
          </Button>
        </div>
      </header>

      {open ? (
        <ol
          id="integration-guide-steps"
          className="grid gap-px border-t border-border bg-border sm:grid-cols-2 lg:grid-cols-4"
        >
          {steps.map((step, index) => {
            const isNext = step.id === nextStepId;
            const Icon = STEP_ICON[step.id];
            const kind = step.cta?.action.kind;
            const isWrite = kind === 'connect' || kind === 'add_target';
            return (
              <li
                key={step.id}
                className={cn(
                  'relative flex flex-col gap-2 bg-card p-4',
                  isNext && 'bg-primary/[0.03]'
                )}
              >
                {index > 0 ? (
                  <ArrowRight
                    className="absolute top-6 -left-2.5 z-10 hidden size-4 rounded-full bg-card text-muted-foreground lg:block"
                    aria-hidden
                  />
                ) : null}
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full border',
                      step.state === 'done' &&
                        'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                      step.state === 'warning' &&
                        'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
                      step.state === 'todo' && 'border-border bg-muted text-muted-foreground'
                    )}
                  >
                    {step.state === 'done' ? (
                      <Check className="size-4" aria-hidden />
                    ) : step.state === 'warning' ? (
                      <CircleAlert className="size-4" aria-hidden />
                    ) : (
                      <Icon className="size-4" aria-hidden />
                    )}
                  </span>
                  <span className="sr-only">{stateLabel[step.state]}:</span>
                  <p className="text-sm font-medium text-foreground">
                    <span className="mr-1 text-muted-foreground tabular-nums">{index + 1}.</span>
                    {step.title}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">{step.caption}</p>
                <p
                  className={cn(
                    'text-xs font-medium',
                    step.state === 'done'
                      ? 'text-foreground/80'
                      : step.state === 'warning'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-muted-foreground'
                  )}
                >
                  {step.status}
                </p>
                {step.cta ? (
                  <div className="mt-auto pt-1">
                    <EditorOnly allowed={canWrite || !isWrite}>
                      <Button
                        size="sm"
                        variant={isNext ? 'default' : 'outline'}
                        disabled={isWrite && !canWrite}
                        onClick={() => onAction(step.cta!.action)}
                      >
                        {step.cta.label}
                      </Button>
                    </EditorOnly>
                  </div>
                ) : null}
              </li>
            );
          })}

          <li className="relative flex flex-col gap-2 bg-secondary p-4">
            <ArrowRight
              className="absolute top-6 -left-2.5 z-10 hidden size-4 rounded-full bg-card text-muted-foreground lg:block"
              aria-hidden
            />
            <div className="flex items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Ticket className="size-4" aria-hidden />
              </span>
              <p className="text-sm font-medium text-foreground">Issue is filed</p>
            </div>
            <p className="text-xs text-muted-foreground">
              <Zap className="mr-1 inline size-3 align-[-2px]" aria-hidden />
              When a matching incident opens, Statter files the issue, links it on the incident and
              keeps it in sync.
            </p>
            <p className="text-xs font-medium text-muted-foreground">
              {isComplete ? 'Ready for the next incident' : 'Waits for the steps before it'}
            </p>
          </li>
        </ol>
      ) : null}
    </section>
  );
};

export { IntegrationSetupGuide };
