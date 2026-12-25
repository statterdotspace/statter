import { CalendarCheck2, CalendarClock, CalendarSync, Repeat, Repeat1, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { MaintenanceRecurrence, MaintenanceWindowPhase } from '../model/types';

interface MaintenancePhaseMeta {
  label: string;
  icon: LucideIcon;
  dotClass: string;
  textClass: string;
}

/**
 * The single source of truth for how a window's phase is pictured — dot, text
 * colour and icon. Only a window that is muting alerts right now stands out.
 */
export const maintenancePhaseMeta: Record<MaintenanceWindowPhase, MaintenancePhaseMeta> = {
  scheduled: {
    label: 'Scheduled',
    icon: CalendarClock,
    dotClass: 'bg-sky-500',
    textClass: 'text-muted-foreground',
  },
  in_progress: {
    label: 'In progress',
    icon: Wrench,
    dotClass: 'bg-primary',
    textClass: 'text-primary',
  },
  completed: {
    label: 'Completed',
    icon: CalendarCheck2,
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground/70',
  },
};

export const maintenanceRecurrenceLabel: Record<MaintenanceRecurrence, string> = {
  once: 'One-time',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

/** The glyph for a window's recurrence rule. Pair with `maintenanceRecurrenceLabel`. */
export const maintenanceRecurrenceIcon: Record<MaintenanceRecurrence, LucideIcon> = {
  once: Repeat1,
  weekly: Repeat,
  monthly: CalendarSync,
};
