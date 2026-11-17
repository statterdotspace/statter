'use client';

import { useEffect, useMemo, useState } from 'react';
import type { SloMonitorRow } from '@/entities/analytics';

export const SLO_PAGE_SIZE = 8;

export interface SloTableModel {
  rows: SloMonitorRow[];
  page: number;
  totalPages: number;
  totalRows: number;
  /** 1-based index of the first row on the page, for the "x–y of z" line. */
  rangeStart: number;
  rangeEnd: number;
  setPage: (page: number) => void;
  visiblePages: number[];
}

const buildVisiblePages = (page: number, totalPages: number): number[] => {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
};

/**
 * Sorts monitors by error-budget burn and slices them into pages. The SLO
 * endpoint returns the whole list at once, so paging stays client-side.
 */
export const useSloTable = (monitors: SloMonitorRow[] | undefined): SloTableModel => {
  const [page, setPage] = useState(1);

  const sorted = useMemo(
    () => [...(monitors ?? [])].sort((a, b) => b.errorBudgetBurnPct - a.errorBudgetBurnPct),
    [monitors]
  );

  const totalRows = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / SLO_PAGE_SIZE));

  // A new range / filter can shrink the list under the current page.
  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const safePage = Math.min(page, totalPages);
  const rangeStart = totalRows === 0 ? 0 : (safePage - 1) * SLO_PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalRows, safePage * SLO_PAGE_SIZE);

  return {
    rows: sorted.slice((safePage - 1) * SLO_PAGE_SIZE, safePage * SLO_PAGE_SIZE),
    page: safePage,
    totalPages,
    totalRows,
    rangeStart,
    rangeEnd,
    setPage: (next: number) => setPage(Math.min(Math.max(1, next), totalPages)),
    visiblePages: buildVisiblePages(safePage, totalPages),
  };
};
