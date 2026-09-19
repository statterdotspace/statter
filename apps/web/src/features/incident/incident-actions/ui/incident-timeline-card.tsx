'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { useState } from 'react';
import { ArrowDownWideNarrow, MessageSquare, Send, History } from 'lucide-react';
import {
  incidentEventDotClass,
  incidentEventLabel,
  type Incident,
  type IncidentEvent,
} from '@/entities/incident';
import { cn } from '@/shared/lib/utils';
import { Button } from '@statter/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Textarea } from '@statter/ui/components/textarea';
import { useIncidentActions } from '../model/use-incident-actions';
import { useIncidentTimeline } from '../model/use-incident-timeline';

interface IncidentTimelineCardProps {
  incident: Incident;
}

const formatTime = (value: string) =>
  new Date(value).toLocaleString('uk-UA', { dateStyle: 'medium', timeStyle: 'medium' });

/** "Notified 3 destination(s) via slack, email" → the delivery detail. */
const describeEvent = (event: IncidentEvent): string | null => {
  if (event.message) return event.message;
  return incidentEventLabel[event.type] ?? null;
};

/**
 * The incident timeline — detection, every notification with its outcome,
 * each escalation tier, acknowledgements and comments. A post-mortem that
 * mostly writes itself.
 */
const IncidentTimelineCard = ({ incident }: IncidentTimelineCardProps) => {
  const timelineQuery = useIncidentTimeline(incident.id);
  const actions = useIncidentActions({
    incidentId: incident.id,
    monitorId: incident.monitorId,
  });

  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<'all' | 'activity' | 'notifications' | 'notes'>('all');
  const [newestFirst, setNewestFirst] = useState(false);

  const handleSubmit = async () => {
    const message = draft.trim();
    if (!message) return;

    await actions.comment(message);
    setDraft('');
  };

  const allEvents = timelineQuery.data ?? [];
  const events = allEvents
    .filter((event) => {
      if (filter === 'notifications') return event.type === 'notified';
      if (filter === 'notes') return event.type === 'commented';
      if (filter === 'activity') return event.type !== 'notified' && event.type !== 'commented';
      return true;
    })
    .sort(
      (a, b) =>
        (newestFirst ? -1 : 1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    );

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-base font-semibold text-neutral-900">
          Timeline{' '}
          <span className="ml-1 text-xs font-normal text-neutral-400">
            {allEvents.length} events
          </span>
        </CardTitle>
        <CardDescription className="text-xs">
          Detection, every notification, and what the team did about it.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-1 border-b border-neutral-100 pb-3">
          {(['all', 'activity', 'notifications', 'notes'] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? 'secondary' : 'ghost'}
              className="text-xs capitalize"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value}
            </Button>
          ))}
          <Button
            size="icon-sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => setNewestFirst(!newestFirst)}
            aria-label={newestFirst ? 'Show oldest first' : 'Show newest first'}
            title={newestFirst ? 'Newest first' : 'Oldest first'}
          >
            <ArrowDownWideNarrow className={cn('size-4', newestFirst && 'rotate-180')} />
          </Button>
        </div>
        {timelineQuery.isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-12 animate-pulse rounded-lg bg-neutral-100" />
            ))}
          </div>
        ) : timelineQuery.isError ? (
          <div className="space-y-2 py-4 text-center text-xs text-neutral-500">
            <p>Could not load the timeline.</p>
            <Button size="sm" variant="outline" onClick={() => timelineQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : events.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History className="size-5" />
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
          <ol className="relative ml-1 space-y-5 border-l border-neutral-200 pl-5">
            {events.map((event) => (
              <li key={event.id} className="relative">
                <span
                  className={cn(
                    'absolute -left-6.25 top-1.5 size-2.5 rounded-full ring-4 ring-white',
                    incidentEventDotClass[event.type] ?? 'bg-neutral-400'
                  )}
                />
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-sm font-medium text-neutral-900">
                    {incidentEventLabel[event.type] ?? event.type}
                  </span>
                  <time className="text-xs text-neutral-400" dateTime={event.createdAt}>
                    {formatTime(event.createdAt)}
                  </time>
                  {event.actor ? (
                    <span className="text-xs text-neutral-500">by {event.actor.email}</span>
                  ) : null}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-neutral-600">
                  {describeEvent(event)}
                </p>
              </li>
            ))}
          </ol>
        )}

        <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3">
          <label
            htmlFor="incident-comment"
            className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 uppercase tracking-wide"
          >
            <MessageSquare className="size-3.5" />
            Add a note
          </label>
          <Textarea
            id="incident-comment"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Add findings, context or a handoff note…"
            className="bg-white text-sm"
            rows={3}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!draft.trim() || actions.isCommenting}
            >
              <Send className="mr-1.5 size-3.5" />
              {actions.isCommenting ? 'Posting…' : 'Add note'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export { IncidentTimelineCard };
