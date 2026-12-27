import { MONITOR_REGION_IDS, getMonitorRegion, getMonitorRegionLabel } from '@statter/utils';
import type { MonitorRegion } from '../model/types';

/** Every region the product knows, in display order — derived from the `@statter/utils` registry. */
export const monitorRegionOptions: MonitorRegion[] = [...MONITOR_REGION_IDS];

/** Region used when a form needs an initial pick. */
export const defaultMonitorRegion: MonitorRegion = monitorRegionOptions[0];

/** City name ("New York"); the raw id for a region the registry does not list. */
export const monitorRegionLabel = (region: string): string => getMonitorRegionLabel(region);

/** Flag emoji of the region's country, or '' when unknown. */
export const monitorRegionFlag = (region: string): string => getMonitorRegion(region)?.flag ?? '';

/** "🇸🇪 Stockholm" — city with its flag, for pickers and chips. */
export const monitorRegionLabelWithFlag = (region: string): string => {
  const flag = monitorRegionFlag(region);
  return flag ? `${flag} ${monitorRegionLabel(region)}` : monitorRegionLabel(region);
};

/** One chart colour per registry slot, wrapping around when there are more cities than colours. */
const REGION_COLORS = [
  'var(--primary)',
  'var(--chart-2)',
  'oklch(0.62 0.15 162)', // emerald
  'oklch(0.70 0.15 55)', // amber
  'var(--chart-1)',
  'oklch(0.60 0.18 300)', // violet
];

export const monitorRegionColor = (region: string): string => {
  const index = (MONITOR_REGION_IDS as readonly string[]).indexOf(region);
  return REGION_COLORS[(index === -1 ? 0 : index) % REGION_COLORS.length];
};
