'use client';

import { DEFAULT_INCIDENTS_DISPLAY, useListDisplay } from '@/entities/workspace-preferences';

/** The member's saved incidents Display slice and its setters. */
export const useIncidentsDisplay = () =>
  useListDisplay('incidentsDisplay', DEFAULT_INCIDENTS_DISPLAY);
