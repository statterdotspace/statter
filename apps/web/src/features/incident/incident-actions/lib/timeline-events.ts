import type { IncidentEvent } from '@/entities/incident';

export type TimelineFilter = 'all' | 'activity' | 'notifications' | 'assignments' | 'notes';

export const timelineFilterLabel: Record<TimelineFilter, string> = {
  all: 'All',
  activity: 'Activity',
  notifications: 'Notifications',
  assignments: 'Assignments',
  notes: 'Notes',
};

const matchesFilter = (event: IncidentEvent, filter: TimelineFilter): boolean => {
  switch (filter) {
    case 'notifications':
      return event.type === 'notified';
    case 'notes':
      return event.type === 'commented' || event.type === 'noted';
    case 'assignments':
      return event.type === 'assigned';
    case 'activity':
      return (
        event.type !== 'notified' &&
        event.type !== 'commented' &&
        event.type !== 'noted' &&
        event.type !== 'assigned'
      );
    default:
      return true;
  }
};

/** The events a filter tab shows, newest or oldest first. Does not mutate the input. */
export const selectTimelineEvents = (
  events: IncidentEvent[],
  filter: TimelineFilter,
  newestFirst: boolean
): IncidentEvent[] =>
  events
    .filter((event) => matchesFilter(event, filter))
    .sort(
      (a, b) =>
        (newestFirst ? -1 : 1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    );
