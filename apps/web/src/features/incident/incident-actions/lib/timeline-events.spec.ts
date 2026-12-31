import type { IncidentEvent, IncidentEventType } from '@/entities/incident';
import { selectTimelineEvents } from './timeline-events';

const event = (id: string, type: IncidentEventType, createdAt: string): IncidentEvent => ({
  id,
  incidentId: 'incident-1',
  type,
  message: null,
  metadata: null,
  createdAt,
  actor: null,
});

const events = [
  event('a', 'detected', '2026-01-01T10:00:00Z'),
  event('b', 'notified', '2026-01-01T10:01:00Z'),
  event('c', 'commented', '2026-01-01T10:02:00Z'),
  event('d', 'assigned', '2026-01-01T10:03:00Z'),
  event('e', 'noted', '2026-01-01T10:04:00Z'),
  event('f', 'resolved', '2026-01-01T10:05:00Z'),
];

const ids = (list: IncidentEvent[]) => list.map((item) => item.id);

describe('selectTimelineEvents', () => {
  it('sorts newest first or oldest first without mutating the input', () => {
    const input = [...events];
    expect(ids(selectTimelineEvents(input, 'all', true))).toEqual(['f', 'e', 'd', 'c', 'b', 'a']);
    expect(ids(selectTimelineEvents(input, 'all', false))).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(ids(input)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('splits events between the filter tabs', () => {
    expect(ids(selectTimelineEvents(events, 'notifications', false))).toEqual(['b']);
    expect(ids(selectTimelineEvents(events, 'notes', false))).toEqual(['c', 'e']);
    expect(ids(selectTimelineEvents(events, 'assignments', false))).toEqual(['d']);
    expect(ids(selectTimelineEvents(events, 'activity', false))).toEqual(['a', 'f']);
  });
});
