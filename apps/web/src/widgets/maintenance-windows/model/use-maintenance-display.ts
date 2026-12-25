'use client';

import { DEFAULT_MAINTENANCE_DISPLAY, useListDisplay } from '@/entities/workspace-preferences';

/** The member's saved maintenance Display slice and its setters. */
export const useMaintenanceDisplay = () =>
  useListDisplay('maintenanceDisplay', DEFAULT_MAINTENANCE_DISPLAY);
