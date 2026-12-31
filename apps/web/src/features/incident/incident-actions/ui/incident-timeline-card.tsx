'use client';

import {
  AlertCircle,
  ArrowUp,
  Bell,
  CheckCircle2,
  History,
  Link2,
  Lock,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserRound,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { incidentEventLabel, type Incident, type IncidentEvent } from '@/entities/incident';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { Button } from '@statter/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { Textarea } from '@statter/ui/components/textarea';
import { timelineFilterLabel, type TimelineFilter } from '../lib/timeline-events';
import { useIncidentActivity, type ActivityComposerMode } from '../model/use-incident-activity';

interface IncidentTimelineCardProps {
  incident: Incident;
}

/** Lucide glyph + tint for each kind of entry; the rail itself stays neutral. */
const eventVisual: Record<IncidentEvent['type'], { icon: LucideIcon; className: string }> = {
  detected: { icon: AlertCircle, className: 'text-destructive' },
  notified: { icon: Bell, className: 'text-sky-600 dark:text-sky-400' },
  escalated: { icon: ArrowUp, className: 'text-orange-600 dark:text-orange-400' },
  acknowledged: { icon: ShieldCheck, className: 'text-amber-600 dark:text-amber-400' },
  assigned: { icon: UserRound, className: 'text-violet-600 dark:text-violet-400' },
  commented: { icon: MessageSquare, className: 'text-muted-foreground' },
  noted: { icon: Lock, className: 'text-amber-600 dark:text-amber-400' },
  severity_changed: { icon: TrendingUp, className: 'text-fuchsia-600 dark:text-fuchsia-400' },
  resolved: { icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400' },
  external_issue_linked: { icon: Link2, className: 'text-indigo-600 dark:text-indigo-400' },
  external_issue_updated: { icon: RefreshCw, className: 'text-indigo-600 dark:text-indigo-400' },
  external_issue_failed: { icon: XCircle, className: 'text-destructive' },
};

/** Comments and notes are written by people, so they get a content block. */
const isAuthoredEvent = (event: IncidentEvent) =>
  event.type === 'commented' || event.type === 'noted';

const FILTERS = Object.keys(timelineFilterLabel) as TimelineFilter[];

const COMPOSER_MODES: Record<ActivityComposerMode, { tab: string; submit: string }> = {
  comment: { tab: 'Comment', submit: 'Comment' },
  note: { tab: 'Internal note', submit: 'Add internal note' },
};

/**
 * The incident activity — detection, every notification with its outcome,
 * each escalation tier, acknowledgements and comments, as a compact feed on a
 * vertical rail. A post-mortem that mostly writes itself.
 */
const IncidentTimelineCard = ({ incident }: IncidentTimelineCardProps) => {
  const formatter = useDateFormatter();
  const activity = useIncidentActivity(incident);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <h2 className="flex items-baseline gap-2 text-sm font-semibold text-foreground">
          Activity
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            {activity.totalCount}
          </span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={activity.filter}
            onValueChange={(value) => activity.setFilter(value as TimelineFilter)}
          >
            <TabsList variant="line" className="h-7">
              {FILTERS.map((filter) => (
                <TabsTrigger key={filter} value={filter} className="px-1.5 text-xs">
                  {timelineFilterLabel[filter]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Select
            items={{ newest: 'Newest first', oldest: 'Oldest first' }}
            value={activity.newestFirst ? 'newest' : 'oldest'}
            onValueChange={(value) => activity.setNewestFirst(value === 'newest')}
          >
            <SelectTrigger className="w-[140px]" aria-label="Sort order">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {activity.isLoading ? (
        <div className="space-y-4 py-1">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : activity.isError ? (
        <div className="space-y-2 py-4 text-center text-xs text-muted-foreground">
          <p>Could not load the activity.</p>
          <Button size="sm" variant="outline" onClick={activity.retry}>
            Try again
          </Button>
        </div>
      ) : activity.events.length === 0 ? (
        <Empty className="py-8">
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={History} />
            </EmptyMedia>
            <EmptyTitle>
              {activity.filter !== 'all' ? 'No matching events' : 'No events yet'}
            </EmptyTitle>
            <EmptyDescription>
              {activity.filter !== 'all'
                ? 'Choose another filter to see more events.'
                : 'Incident updates and actions will appear here.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ol className="relative">
          {activity.events.map((event, index) => {
            const visual = eventVisual[event.type] ?? eventVisual.commented;
            const Icon = visual.icon;
            const isLast = index === activity.events.length - 1;
            const message = event.message;

            return (
              <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                {!isLast ? (
                  <span aria-hidden className="absolute top-6 bottom-0 left-3 w-px bg-border" />
                ) : null}
                <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-background">
                  <Icon className={cn('size-3.5', visual.className)} aria-hidden />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm leading-5">
                    {event.actor ? (
                      <span className="font-medium text-foreground">{event.actor.email}</span>
                    ) : null}
                    <span
                      className={cn(
                        event.actor ? 'text-muted-foreground' : 'font-medium text-foreground'
                      )}
                    >
                      {incidentEventLabel[event.type] ?? event.type}
                    </span>
                    <span className="text-muted-foreground" aria-hidden>
                      ·
                    </span>
                    <time
                      className="text-xs text-muted-foreground tabular-nums"
                      dateTime={event.createdAt}
                    >
                      {formatter.dateTimeSeconds(event.createdAt)}
                    </time>
                  </p>
                  {message ? (
                    isAuthoredEvent(event) ? (
                      <div
                        className={cn(
                          'mt-1.5 rounded-md border border-border px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground',
                          event.type === 'noted' &&
                            'border-amber-500/30 bg-amber-500/5 dark:border-amber-500/20'
                        )}
                      >
                        {message}
                      </div>
                    ) : (
                      <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-muted-foreground">
                        {message}
                      </p>
                    )
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="rounded-md border border-border bg-background focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
        <Tabs
          value={activity.mode}
          onValueChange={(value) => activity.setMode(value as ActivityComposerMode)}
        >
          <TabsList variant="line" className="h-8 px-2">
            {(Object.keys(COMPOSER_MODES) as ActivityComposerMode[]).map((mode) => (
              <TabsTrigger key={mode} value={mode} className="text-xs">
                {COMPOSER_MODES[mode].tab}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Textarea
          id="incident-comment"
          value={activity.draft}
          onChange={(event) => activity.setDraft(event.target.value)}
          placeholder="Add findings, context or a handoff note…"
          className="min-h-[64px] resize-none border-0 bg-transparent px-3 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
          rows={3}
        />
        <div className="flex items-center justify-end px-2 pb-2">
          <Button onClick={activity.submit} disabled={!activity.canSubmit}>
            {COMPOSER_MODES[activity.mode].submit}
          </Button>
        </div>
      </div>
    </section>
  );
};

export { IncidentTimelineCard };
