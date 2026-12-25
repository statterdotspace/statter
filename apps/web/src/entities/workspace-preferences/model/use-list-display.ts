'use client';

import { useMemo } from 'react';
import { useUpdateListDisplay, useWorkspacePreferences } from './query';
import type { ListDisplayKey, ListDisplayPreferences, ListViewMode } from './types';

/**
 * Resolves the member's saved Display slice for one list over its built-in
 * defaults and exposes setters that persist each change. Everything a Display
 * panel needs (view mode, ordering, columns) flows through here.
 */
export const useListDisplay = (key: ListDisplayKey, defaults: ListDisplayPreferences) => {
  const preferencesQuery = useWorkspacePreferences();
  const update = useUpdateListDisplay(key);

  const display = useMemo<ListDisplayPreferences>(
    () => ({ ...defaults, ...(preferencesQuery.data?.[key] ?? {}) }),
    [defaults, key, preferencesQuery.data]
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
