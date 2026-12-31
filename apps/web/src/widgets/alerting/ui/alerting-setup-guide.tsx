'use client';

import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, ChevronUp, CircleAlert, Zap } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Progress } from '@statter/ui/components/progress';
import { cn } from '@/shared/lib/utils';
import type { SetupStep } from '../model/build-setup-steps';
import type { AlertingSection } from '../model/sections';

interface AlertingSetupGuideProps {
  steps: SetupStep[];
  doneCount: number;
  total: number;
  isComplete: boolean;
  nextStepId: SetupStep['id'] | null;
  open: boolean;
  onToggle: () => void;
  onOpenSection: (section: AlertingSection) => void;
}

const stateIcon = (step: SetupStep) => {
  if (step.state === 'done') return <Check className="size-3.5" aria-hidden />;
  if (step.state === 'warning') return <CircleAlert className="size-3.5" aria-hidden />;
  return <step.icon className="size-3.5" aria-hidden />;
};

const stateLabel: Record<SetupStep['state'], string> = {
  done: 'Set up',
  todo: 'Not set up',
  warning: 'Needs attention',
};

/**
 * "How it works" as the incident's own path — monitor fails → confirm →
 * notify → escalate → on-call — with each step's state and the one thing to
 * do next. It folds into a single line once everything is in place.
 */
const AlertingSetupGuide = ({
  steps,
  doneCount,
  total,
  isComplete,
  nextStepId,
  open,
  onToggle,
  onOpenSection,
}: AlertingSetupGuideProps) => (
  <section
    aria-labelledby="alerting-guide-title"
    className="overflow-hidden rounded-lg border border-border bg-background"
  >
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1">
        <h2 id="alerting-guide-title" className="text-sm font-medium text-foreground">
          {isComplete ? 'Alerting is set up' : 'How alerting works'}
        </h2>
        <p className="text-xs text-muted-foreground">
          {isComplete
            ? 'Every step of the path below is configured. Try a sample incident underneath to double-check.'
            : 'When a monitor fails, the incident travels through these steps. Set them up left to right.'}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex w-32 flex-col gap-1">
          <span className="text-xs text-muted-foreground tabular-nums">
            {doneCount} of {total} set up
          </span>
          <Progress value={(doneCount / total) * 100} aria-label="Setup progress" />
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls="alerting-guide-steps"
        >
          {open ? <ChevronUp /> : <ChevronDown />}
          {open ? 'Hide' : 'Show steps'}
        </Button>
      </div>
    </header>

    {open ? (
      <ol
        id="alerting-guide-steps"
        className="grid gap-px border-t border-border bg-border sm:grid-cols-2 lg:grid-cols-[minmax(9rem,0.7fr)_repeat(4,minmax(0,1fr))]"
      >
        <li className="flex flex-col gap-2 bg-muted/30 p-3">
          <span className="flex size-6 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Zap className="size-3.5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">Monitor fails</p>
            <p className="text-xs text-muted-foreground">A check fails from one or more regions</p>
          </div>
        </li>

        {steps.map((step, index) => {
          const isNext = step.id === nextStepId;
          return (
            <li
              key={step.id}
              className={cn(
                'relative flex flex-col gap-2 bg-background p-3',
                isNext && 'bg-primary/[0.03]'
              )}
            >
              <ArrowRight
                className="absolute top-4 -left-2.5 z-10 hidden size-4 rounded-full bg-background text-muted-foreground lg:block"
                aria-hidden
              />
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border',
                    step.state === 'done' &&
                      'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                    step.state === 'warning' &&
                      'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
                    step.state === 'todo' && 'border-border bg-muted text-muted-foreground'
                  )}
                >
                  {stateIcon(step)}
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
                    : 'text-amber-700 dark:text-amber-400'
                )}
              >
                {step.status}
              </p>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                {step.cta?.href ? (
                  <Button
                    size="sm"
                    variant={isNext ? 'default' : 'outline'}
                    nativeButton={false}
                    render={<Link href={step.cta.href} />}
                  >
                    {step.cta.label}
                  </Button>
                ) : step.cta ? (
                  <Button
                    size="sm"
                    variant={isNext ? 'default' : 'outline'}
                    onClick={() => onOpenSection(step.section)}
                  >
                    {step.cta.label}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="-ml-2 text-muted-foreground"
                    onClick={() => onOpenSection(step.section)}
                  >
                    Review
                    <ArrowRight />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    ) : null}
  </section>
);

export { AlertingSetupGuide };
