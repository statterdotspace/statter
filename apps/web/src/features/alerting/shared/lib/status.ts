import type { StatusDotMeta } from '@/shared/ui/list-meta';

/**
 * One dot per row instead of a row of badges. Green means "this takes part in
 * alerting", amber means "it would, but something is off", grey means "off".
 */
export const alertingStatusMeta = {
  active: { label: 'Active', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  paused: { label: 'Paused', dotClass: 'bg-amber-400/70', textClass: 'text-muted-foreground' },
  unreachable: {
    label: 'Never reached',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  default: { label: 'Default', dotClass: 'bg-primary', textClass: 'text-foreground/80' },
  inUse: { label: 'In use', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  unused: {
    label: 'Unused',
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
  nobody: {
    label: 'Nobody on call',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
} satisfies Record<string, StatusDotMeta>;
