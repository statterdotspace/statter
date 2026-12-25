'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import {
  describeRecurrence,
  getMaintenanceWindowPhase,
  maintenancePhaseMeta,
  maintenanceRecurrenceIcon,
  maintenanceRecurrenceLabel,
  type MaintenanceWindow,
  type MaintenanceWindowPhase,
} from '@/entities/maintenance-window';
import { toUserBadge } from '@/entities/user';
import { useDateFormatter, type DateFormatter } from '@/shared/lib/date';

const relative = (value: string) => formatDistanceToNowStrict(new Date(value), { addSuffix: true });

/** The window itself: "12 Mar, 02:00 → 04:00" or the recurrence rule with its bound. */
const describeSchedule = (window: MaintenanceWindow, formatter: DateFormatter): string => {
  if (window.recurrence === 'once') {
    const sameDay =
      window.endsAt &&
      formatter.pattern(window.startsAt, 'dateInput') ===
        formatter.pattern(window.endsAt, 'dateInput');
    const end = sameDay ? formatter.time(window.endsAt) : formatter.monthDayTime(window.endsAt);
    return `${formatter.monthDayTime(window.startsAt)} → ${end}`;
  }

  const bound = window.endsAt
    ? ` · until ${formatter.mediumDate(window.endsAt)}`
    : ` · from ${formatter.mediumDate(window.startsAt)}`;
  return `${describeRecurrence(window)}${bound}`;
};

/** "starts in 3 hours" / "ends in 40 minutes" / "ended 2 days ago". */
const describeTiming = (window: MaintenanceWindow, phase: MaintenanceWindowPhase): string => {
  if (phase === 'completed') return window.endsAt ? `ended ${relative(window.endsAt)}` : 'ended';
  if (window.recurrence === 'once') {
    return phase === 'scheduled'
      ? `starts ${relative(window.startsAt)}`
      : `ends ${window.endsAt ? relative(window.endsAt) : 'soon'}`;
  }
  if (phase === 'in_progress') return 'muting alerts now';
  return new Date(window.startsAt).getTime() > Date.now()
    ? `first run ${relative(window.startsAt)}`
    : 'between occurrences';
};

/**
 * Everything a maintenance row or card renders, derived once: the phase as a
 * dot, the schedule and how far away it is, the scope, status-page reach and
 * who scheduled it.
 */
export const useMaintenanceWindowRowView = (window: MaintenanceWindow) => {
  const formatter = useDateFormatter();
  const phase = getMaintenanceWindowPhase(window);
  const scope = window.monitorId ? [window.monitor?.name ?? 'Deleted monitor'] : ['All monitors'];

  return {
    phase,
    phaseMeta: maintenancePhaseMeta[phase],
    isActive: phase === 'in_progress',
    isCompleted: phase === 'completed',
    recurrenceLabel: maintenanceRecurrenceLabel[window.recurrence],
    RecurrenceIcon: maintenanceRecurrenceIcon[window.recurrence],
    schedule: describeSchedule(window, formatter),
    timing: describeTiming(window, phase),
    timingExact:
      window.recurrence === 'once'
        ? `${formatter.dateTime(window.startsAt)} → ${formatter.dateTime(window.endsAt)}`
        : `${describeRecurrence(window)} (${window.timezone ?? formatter.timezone})`,
    scope,
    isWorkspaceWide: !window.monitorId,
    statusPagesLabel: window.publishToStatusPages ? 'Announced' : 'Not announced',
    creator: toUserBadge(window.createdBy),
    createdRelative: relative(window.createdAt),
    createdExact: formatter.dateTime(window.createdAt),
  };
};

export type MaintenanceWindowRowView = ReturnType<typeof useMaintenanceWindowRowView>;
