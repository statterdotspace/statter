'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Trash2, X } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { useMemberSelection } from './member-selection';

/**
 * Floating bulk-action bar for the members list. It only appears once at least
 * one row is selected, so the page is free of chrome the rest of the time.
 */
export const MemberSelectionBar = () => {
  const selection = useMemberSelection();
  const count = selection.selected.size;

  return (
    <AnimatePresence initial={false}>
      {count > 0 ? (
        <motion.div
          key="selection"
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 10, opacity: 0 }}
          transition={{ duration: 0.12, ease: 'easeInOut' }}
          className="absolute bottom-8 left-1/2 z-10 flex min-h-16 w-[468px] max-w-[calc(100%-2rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-lg shadow-black/5"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-700">
            <button
              type="button"
              aria-label="Clear selection"
              onClick={selection.clear}
              disabled={selection.isDeleting}
              className="inline-flex size-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-50"
            >
              <X className="size-4" />
            </button>
            <span aria-live="polite">{count} selected</span>
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="gap-2"
            onClick={selection.removeSelected}
            disabled={selection.isDeleting}
          >
            <Trash2 className="size-3.5" />
            {selection.isDeleting ? 'Deleting...' : 'Delete'}
          </Button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
