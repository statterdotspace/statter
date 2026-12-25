'use client';

import { DEFAULT_MONITORS_DISPLAY, useListDisplay } from '@/entities/workspace-preferences';

/** The member's saved monitors Display slice and its setters. */
export const useMonitorsDisplay = () => useListDisplay('monitorsDisplay', DEFAULT_MONITORS_DISPLAY);
