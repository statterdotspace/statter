import {
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfYear,
  subDays,
  subHours,
  subMonths,
} from 'date-fns';

export type DateRangePresetKey =
  | 'last_24h'
  | 'last_7d'
  | 'last_30d'
  | 'last_3m'
  | 'last_12m'
  | 'mtd'
  | 'qtd'
  | 'ytd'
  | 'all'
  | 'custom';

export interface DateRangeValue {
  preset: DateRangePresetKey;
  from: Date;
  to: Date;
}

interface PresetDef {
  key: DateRangePresetKey;
  label: string;
  /** Presets behind a paid plan in the reference UI — currently ungated. */
  premium?: boolean;
}

// Order matches the reference picker's preset column.
export const DATE_RANGE_PRESETS: PresetDef[] = [
  { key: 'last_24h', label: 'Last 24 hours' },
  { key: 'last_7d', label: 'Last 7 days' },
  { key: 'last_30d', label: 'Last 30 days' },
  { key: 'last_3m', label: 'Last 3 months', premium: true },
  { key: 'last_12m', label: 'Last 12 months', premium: true },
  { key: 'mtd', label: 'Month to Date', premium: true },
  { key: 'qtd', label: 'Quarter to Date', premium: true },
  { key: 'ytd', label: 'Year to Date', premium: true },
  { key: 'all', label: 'All Time', premium: true },
  { key: 'custom', label: 'Custom range', premium: true },
];

const PRESET_LABEL = new Map(DATE_RANGE_PRESETS.map((p) => [p.key, p.label]));

export const dateRangePresetLabel = (key: DateRangePresetKey): string =>
  PRESET_LABEL.get(key) ?? 'Custom range';

/**
 * Resolve a fixed preset into a concrete `{ from, to }`. `custom` is not a fixed
 * preset — the caller supplies the range from the calendar — so it falls back to
 * the last 7 days here.
 */
export const resolveDateRangePreset = (key: DateRangePresetKey): { from: Date; to: Date } => {
  const to = new Date();

  switch (key) {
    case 'last_24h':
      return { from: subHours(to, 24), to };
    case 'last_7d':
      return { from: subDays(to, 7), to };
    case 'last_30d':
      return { from: subDays(to, 30), to };
    case 'last_3m':
      return { from: subMonths(to, 3), to };
    case 'last_12m':
      return { from: subMonths(to, 12), to };
    case 'mtd':
      return { from: startOfMonth(to), to };
    case 'qtd':
      return { from: startOfQuarter(to), to };
    case 'ytd':
      return { from: startOfYear(to), to };
    case 'all':
      return { from: new Date(0), to };
    case 'custom':
    default:
      return { from: startOfDay(subDays(to, 7)), to };
  }
};

export const makeDateRangeValue = (key: DateRangePresetKey): DateRangeValue => ({
  preset: key,
  ...resolveDateRangePreset(key),
});

/** Bucket granularity for a span — hourly for short windows, daily otherwise. */
export const bucketForSpanMs = (spanMs: number): 'hour' | 'day' =>
  spanMs <= 2 * 24 * 60 * 60 * 1000 ? 'hour' : 'day';
