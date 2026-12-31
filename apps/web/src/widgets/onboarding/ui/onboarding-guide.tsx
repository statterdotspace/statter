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
        <PopoverContent side="top" align="end" sideOffset={12} className="w-[340px] gap-0 p-0">
          <div className="border-b border-border px-4 pt-3 pb-3">
            <div className="flex items-center justify-between gap-3">
              <PopoverTitle className="text-sm font-semibold">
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
            <div className="mt-3 flex items-center gap-2">
              <div aria-hidden="true" className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${(count / onboardingSteps.length) * 100}%` }}
                />
              </div>
              <p aria-live="polite" className="text-xs text-muted-foreground tabular-nums">
                {count} of {onboardingSteps.length} completed
              </p>
            </div>
          </div>
          <div className="p-2">
            <ul className="flex flex-col">
              {onboardingSteps.map(({ id, label, path }) => (
                <li key={id}>
                  <Link
                    href={`/${workspaceSlug}/${path}`}
                    onClick={() => update({ collapsed: true })}
                    className="group flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-popover-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    {progress.completed[id] ? (
                      <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check aria-hidden="true" className="size-3" />
                        <span className="sr-only">Completed:</span>
                      </span>
                    ) : (
                      <span className="size-4 shrink-0 rounded-full border border-dashed border-muted-foreground/60">
                        <span className="sr-only">Incomplete:</span>
                      </span>
                    )}
                    <span
                      className={
                        progress.completed[id]
                          ? 'flex-1 text-muted-foreground line-through'
                          : 'flex-1'
                      }
                    >
                      {label}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                    />
                  </Link>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              onClick={() => update({ dismissed: true })}
              variant="secondary"
              className="mt-2 w-full"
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
