'use client';

import { useMemo } from 'react';
import {
  DEFAULT_MONITORS_DISPLAY,
  useUpdateMonitorsDisplay,
  useWorkspacePreferences,
  type ListDisplayPreferences,
  type ListViewMode,
} from '@/entities/workspace-preferences';

/**
 * Resolves the member's saved monitors Display slice over the built-in defaults
 * and exposes setters that persist each change. Everything the Display panel
 * needs (view mode, ordering, archived toggle, columns) flows through here.
 */
export const useMonitorsDisplay = () => {
  const preferencesQuery = useWorkspacePreferences();
  const update = useUpdateMonitorsDisplay();

  const display = useMemo<ListDisplayPreferences>(
    () => ({ ...DEFAULT_MONITORS_DISPLAY, ...(preferencesQuery.data?.monitorsDisplay ?? {}) }),
    [preferencesQuery.data]
  );

  const patch = (partial: Partial<ListDisplayPreferences>) =>
    update.mutate({ ...display, ...partial });

  return {
    display,
    isLoading: preferencesQuery.isLoading,
    setViewMode: (viewMode: ListViewMode) => patch({ viewMode }),
    setSort: (sortBy: string, sortOrder: 'ASC' | 'DESC') => patch({ sortBy, sortOrder }),
    setDisplayProperties: (displayProperties: string[]) => patch({ displayProperties }),
  };
};
