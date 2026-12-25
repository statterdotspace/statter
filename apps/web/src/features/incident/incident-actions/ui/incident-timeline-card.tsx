'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Bell,
  CheckCircle2,
  History,
  Link2,
  Lock,
  MessageSquare,
  Plus,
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
import { Avatar, AvatarFallback } from '@statter/ui/components/avatar';
import { Button } from '@statter/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@statter/ui/components/card';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Separator } from '@statter/ui/components/separator';
import { Tabs, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { Textarea } from '@statter/ui/components/textarea';
import { useIncidentActions } from '../model/use-incident-actions';
import { useIncidentTimeline } from '../model/use-incident-timeline';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface IncidentTimelineCardProps {
  incident: Incident;
}

type TimelineFilter = 'all' | 'activity' | 'notifications' | 'assignments' | 'notes';

/** Lucide glyph + soft colour for each kind of timeline entry. */
const eventVisual: Record<IncidentEvent['type'], { icon: LucideIcon; className: string }> = {
  detected: {
    icon: AlertCircle,
    className: 'bg-destructive/10 text-destructive border border-destructive/10',
  },
  notified: { icon: Bell, className: 'bg-blue-500/10 text-blue-500 border border-blue-500/10' },
  escalated: {
    icon: ArrowUp,
    className: 'bg-orange-500/10 text-orange-500 border border-orange-500/10',
  },
  acknowledged: {
    icon: ShieldCheck,
    className: 'bg-amber-500/10 text-amber-500 border border-amber-500/10',
  },
  assigned: {
    icon: UserRound,
    className: 'bg-violet-500/10 text-violet-500 border border-violet-500/10',
  },
  commented: {
    icon: MessageSquare,
    className: 'bg-muted text-muted-foreground border border-muted',
  },
  noted: {
    icon: Lock,
    className: 'bg-amber-500/10 text-amber-600 border border-amber-500/20 dark:text-amber-400',
  },
  severity_changed: {
    icon: TrendingUp,
    className: 'bg-fuchsia-500/10 text-fuchsia-500 border border-fuchsia-500/10',
  },
  resolved: {
    icon: CheckCircle2,
    className: 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/10',
  },
  external_issue_linked: {
    icon: Link2,
    className: 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/10',
  },
  external_issue_updated: {
    icon: RefreshCw,
    className: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10',
  },
  external_issue_failed: {
    icon: XCircle,
    className: 'bg-destructive/10 text-destructive border border-destructive/10',
  },
};

const describeEvent = (event: IncidentEvent): string | null =>
  event.message ?? incidentEventLabel[event.type] ?? null;

const TABS = {
  COMMENT: 'comment',
  NOTE: 'note',
} as const;

type TabVariant = (typeof TABS)[keyof typeof TABS];

/**
 * The incident timeline — detection, every notification with its outcome,
 * each escalation tier, acknowledgements and comments. A post-mortem that
 * mostly writes itself.
 */
const IncidentTimelineCard = ({ incident }: IncidentTimelineCardProps) => {
  const formatter = useDateFormatter();
  const timelineQuery = useIncidentTimeline(incident.id);
  const actions = useIncidentActions({
    incidentId: incident.id,
    monitorId: incident.monitorId,
  });

  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState<TabVariant>('comment');
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [newestFirst, setNewestFirst] = useState(true);

  const handleSubmit = async () => {
    const message = draft.trim();
    if (!message) return;

    await actions[tab](message);
    setDraft('');
  };

  const allEvents = timelineQuery.data ?? [];
  const events = allEvents
    .filter((event) => {
      if (filter === 'notifications') return event.type === 'notified';
      if (filter === 'notes') return event.type === 'commented' || event.type === 'noted';
      if (filter === 'assignments') return event.type === 'assigned';
      if (filter === 'activity')
        return (
          event.type !== 'notified' &&
          event.type !== 'commented' &&
          event.type !== 'noted' &&
          event.type !== 'assigned'
        );
      return true;
    })
    .sort(
      (a, b) =>
        (newestFirst ? -1 : 1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    );

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 px-5 py-4">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          Timeline
          <span className="text-xs font-normal text-muted-foreground">
            {allEvents.length} events
          </span>
        </CardTitle>
        <Select
          items={{ newest: 'Newest first', oldest: 'Oldest first' }}
          value={newestFirst ? 'newest' : 'oldest'}
          onValueChange={(value) => setNewestFirst(value === 'newest')}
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
      </CardHeader>

      <CardContent className="px-5 pb-2">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as TimelineFilter)}>
          <TabsList className="w-full">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardContent>

      <Separator />

      <CardContent className="px-5 py-5">
        {timelineQuery.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-12 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : timelineQuery.isError ? (
          <div className="space-y-2 py-4 text-center text-xs text-muted-foreground">
            <p>Could not load the timeline.</p>
            <Button size="sm" variant="outline" onClick={() => timelineQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : events.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={History} />
              </EmptyMedia>
              <EmptyTitle>{filter !== 'all' ? 'No matching events' : 'No events yet'}</EmptyTitle>
              <EmptyDescription>
                {filter !== 'all'
                  ? 'Choose another filter to see more events.'
                  : 'Incident updates and actions will appear here.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ol className="space-y-1">
            {events.map((event, index) => {
              const visual = eventVisual[event.type] ?? eventVisual.commented;
              const Icon = visual.icon;
              const isLast = index === events.length - 1;

              return (
                <li key={event.id} className="relative flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full',
                        visual.className
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    {!isLast ? <span className="w-px flex-1 bg-border" /> : null}
                  </div>
                  <div className="min-w-0 pb-5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium text-foreground">
                        {incidentEventLabel[event.type] ?? event.type}
                      </span>
                      <time className="text-xs text-muted-foreground" dateTime={event.createdAt}>
                        {formatter.dateTimeSeconds(event.createdAt)}
                      </time>
                      {event.actor ? (
                        <span className="text-xs text-muted-foreground">
                          by {event.actor.email}
                        </span>
                      ) : null}
                    </div>
                    {describeEvent(event) ? (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                        {describeEvent(event)}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-2 flex gap-3">
          <Avatar className="mt-0.5 hidden sm:flex">
            <AvatarFallback>SS</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 rounded-xl border border-border bg-background focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
            <Tabs value={tab} onValueChange={(value) => setTab(value as TabVariant)}>
              <TabsList variant="line" className="px-2 pt-2">
                <TabsTrigger value={TABS.COMMENT}>Add a note</TabsTrigger>
                <TabsTrigger value={TABS.NOTE}>Internal note</TabsTrigger>
              </TabsList>
            </Tabs>
            <Textarea
              id="incident-comment"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add findings, context or a handoff note…"
              className="min-h-[72px] resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
              rows={3}
            />
            <div className="flex items-center justify-end gap-2 px-3 pb-2.5">
              <Button onClick={handleSubmit} disabled={!draft.trim() || actions.isCommenting}>
                <Plus className="size-3.5" />
                Add {tab === TABS.COMMENT ? 'note' : 'internal note'}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export { IncidentTimelineCard };
