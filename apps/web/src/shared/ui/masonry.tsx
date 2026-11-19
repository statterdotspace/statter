'use client';

import { Children, useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;

export interface MasonryProps {
  children: ReactNode;
  base?: number;
  sm?: number;
  md?: number;
  lg?: number;
  xl?: number;
  gap?: string;
  className?: string;
}

const useColumnCount = (
  base: number,
  sm?: number,
  md?: number,
  lg?: number,
  xl?: number
): number => {
  const [count, setCount] = useState(base);

  useEffect(() => {
    const resolve = () => {
      const width = window.innerWidth;
      let next = base;
      if (sm !== undefined && width >= BREAKPOINTS.sm) next = sm;
      if (md !== undefined && width >= BREAKPOINTS.md) next = md;
      if (lg !== undefined && width >= BREAKPOINTS.lg) next = lg;
      if (xl !== undefined && width >= BREAKPOINTS.xl) next = xl;
      setCount(next);
    };

    resolve();
    window.addEventListener('resize', resolve);
    return () => window.removeEventListener('resize', resolve);
  }, [base, sm, md, lg, xl]);

  return count;
};

export const Masonry = ({
  children,
  base = 1,
  sm,
  md,
  lg,
  xl,
  gap = 'gap-3',
  className,
}: MasonryProps) => {
  const columnCount = useColumnCount(base, sm, md, lg, xl);
  const items = Children.toArray(children);

  const columns: ReactNode[][] = Array.from({ length: columnCount }, () => []);
  items.forEach((item, index) => {
    columns[index % columnCount]!.push(item);
  });

  return (
    <div className={cn('flex items-start', gap, className)}>
      {columns.map((column, index) => (
        <div key={index} className={cn('flex min-w-0 flex-1 flex-col', gap)}>
          {column}
        </div>
      ))}
    </div>
  );
};
