'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Trash2, X } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/shared/lib/utils';

interface SectionFooterNavProps {
  selection?: { count: number; onClear: () => void; onDelete: () => void; isDeleting: boolean };
  label: string;
  base: string;
  sections: { name: string; segment: string }[];
}

export const SectionFooterNav = ({ label, base, sections, selection }: SectionFooterNavProps) => {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="mt-4 absolute bottom-8 left-1/2 z-10 flex min-h-16 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-lg shadow-black/5"
    >
      <AnimatePresence mode="wait" initial={false}>
      {selection && selection.count > 0 ? (
        <motion.div key="selection" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.1, ease: 'easeInOut' }}
          className="flex w-[468px] max-w-full items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-700">
            <button type="button" aria-label="Clear selection" onClick={selection.onClear}
              disabled={selection.isDeleting}
              className="inline-flex size-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-50">
              <X className="size-4" />
            </button>
            <span aria-live="polite">{selection.count} selected</span>
          </div>
          <Button type="button" variant="destructive" size="sm" className="gap-2"
            onClick={selection.onDelete} disabled={selection.isDeleting}>
            <Trash2 className="size-3.5" />{selection.isDeleting ? 'Deleting...' : 'Delete'}
          </Button>
        </motion.div>
      ) : (
        <motion.div key="navigation" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.1, ease: 'easeInOut' }} className="flex items-center gap-2">
      {sections.map(({ name, segment }) => {
        const href = `${base}${segment}`;
        const isActive = pathname === href || (!!segment && pathname.startsWith(`${href}/`));

        return (
          <Link
            key={name}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              isActive
                ? 'bg-primary/10 text-primary'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            )}
          >
            {name}
          </Link>
        );
      })}
        </motion.div>
      )}
      </AnimatePresence>
    </nav>
  );
};
