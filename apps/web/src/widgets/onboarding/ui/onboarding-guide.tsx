'use client';

import Link from 'next/link';
import { Button } from '@statter/ui/components/button';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@statter/ui/components/popover';
import { onboardingSteps, useOnboarding } from '../model/use-onboarding';

interface OnboardingGuideProps {
  workspaceId: string;
  workspaceSlug: string;
  userId: string;
}

export function OnboardingGuide(props: OnboardingGuideProps) {
  return <OnboardingGuideInner key={`${props.userId}:${props.workspaceId}`} {...props} />;
}

function OnboardingGuideInner({ workspaceId, workspaceSlug, userId }: OnboardingGuideProps) {
  const { progress, hidden, update } = useOnboarding(workspaceId, userId);
  if (!progress || hidden) return null;

  const count = onboardingSteps.filter(({ id }) => progress.completed[id]).length;
  const allComplete = count === onboardingSteps.length;
  const open = !progress.collapsed && !progress.dismissed;

  return (
    <aside
      aria-label="Workspace setup"
      className="fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6"
    >
      <Popover
        open={open}
        onOpenChange={(nextOpen) =>
          update({ collapsed: !nextOpen, ...(nextOpen ? { dismissed: false } : {}) })
        }
      >
        <PopoverContent side="top" align="end" sideOffset={12} className="p-0 w-[360px]">
          <div className="border-b border-border bg-muted/40 p-4">
            <div className="flex items-center justify-between gap-3">
              <PopoverTitle className="text-base font-semibold">
                {allComplete ? 'You’re all set!' : 'Complete setup'}
              </PopoverTitle>
              <Button
                type="button"
                aria-label="Collapse setup guide"
                onClick={() => update({ collapsed: true })}
                variant="ghost"
                size="icon-lg"
                className="text-muted-foreground"
              >
                <ChevronDown className="size-4" />
              </Button>
            </div>
            <PopoverDescription>
              {allComplete
                ? 'Your Statter workspace is ready to go.'
                : 'Set up your workspace to get the most out of Statter.'}
            </PopoverDescription>
            <p aria-live="polite" className="mt-3 text-xs text-muted-foreground">
              {count} of {onboardingSteps.length} completed
            </p>
          </div>
          <div className="p-4">
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
              {onboardingSteps.map(({ id, label, path }) => (
                <li key={id}>
                  <Link
                    href={`/${workspaceSlug}/${path}`}
                    onClick={() => update({ collapsed: true })}
                    className="flex min-h-12 items-center gap-3 px-3 py-3 text-sm font-medium text-popover-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    {progress.completed[id] ? (
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Check aria-hidden="true" className="size-4" />
                        <span className="sr-only">Completed:</span>
                      </span>
                    ) : (
                      <span className="size-6 shrink-0 rounded-full border-2 border-dotted border-muted-foreground/50">
                        <span className="sr-only">Incomplete:</span>
                      </span>
                    )}
                    <span className="flex-1">{label}</span>
                    <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              onClick={() => update({ dismissed: true })}
              variant="secondary"
              className="mt-4 w-full"
            >
              Dismiss guide
            </Button>
          </div>
        </PopoverContent>
        <PopoverTrigger render={<Button variant="default" size="lg" className="gap-2 shadow-md" />}>
          {allComplete ? 'Setup complete' : 'Complete setup'}
          <span
            aria-label={`${count} of ${onboardingSteps.length} completed`}
            className="flex size-5 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(var(--background) ${(count / onboardingSteps.length) * 360}deg, var(--muted-foreground) 0deg)`,
            }}
          >
            <span className="flex size-4 items-center justify-center rounded-full bg-primary">
              {allComplete && <Check aria-hidden="true" className="size-3 text-primary" />}
            </span>
          </span>
        </PopoverTrigger>
      </Popover>
    </aside>
  );
}
