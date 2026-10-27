'use client';

import { useEffect } from 'react';

interface UseUnsavedGuardOptions {
  /** Whether the form holds edits the user has not saved yet. */
  isDirty: boolean;
}

/**
 * Warns the browser before a tab close / reload while the form still holds
 * unsaved edits.
 */
export const useUnsavedGuard = ({ isDirty }: UseUnsavedGuardOptions) => {
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Legacy browsers require a truthy returnValue to show the prompt.
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);
};
