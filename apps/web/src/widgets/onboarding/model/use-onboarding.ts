'use client';

import { useEffect, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { monitorApi, notificationsApi, projectApi, statusPageApi } from '@/shared/api';

export const onboardingSteps = [
  { id: 'project', label: 'Create a project', path: 'projects' },
  { id: 'monitor', label: 'Create your first monitor', path: 'monitors' },
  { id: 'notification', label: 'Connect notifications', path: 'settings/notifications' },
  { id: 'statusPage', label: 'Create a status page', path: 'status' },
] as const;

type Step = (typeof onboardingSteps)[number]['id'];
interface Progress {
  completed: Partial<Record<Step, boolean>>;
  collapsed: boolean;
  dismissed: boolean;
}

export function parseProgress(raw: string | null): Progress {
  const fallback: Progress = { completed: {}, collapsed: false, dismissed: false };
  try {
    const value = JSON.parse(raw ?? 'null');
    if (!value || typeof value !== 'object') return fallback;
    return {
      completed: Object.fromEntries(
        onboardingSteps.map(({ id }) => [id, value.completed?.[id] === true])
      ),
      collapsed: value.collapsed === true,
      dismissed: value.dismissed === true,
    };
  } catch {
    return fallback;
  }
}

export function useOnboarding(workspaceId: string, userId: string) {
  const storageKey = `statter:onboarding:v1:${userId}:${workspaceId}`;
  const [progress, setProgress] = useState<Progress | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const read = (initial = false) => {
      const saved = parseProgress(localStorage.getItem(storageKey));
      setProgress(saved);
      // Keep the completion message for this visit; hide the guide on the next load.
      if (initial) setHidden(onboardingSteps.every(({ id }) => saved.completed[id]));
    };
    read(true);
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) read();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [storageKey]);

  // Prefixes match the existing creation mutations, so successful creation refreshes the guide.
  const results = useQueries({
    queries: [
      {
        queryKey: ['projects', 'onboarding', workspaceId],
        queryFn: async () => (await projectApi.list({ perPage: 1 })).data.length > 0,
      },
      {
        queryKey: ['monitors', 'onboarding', workspaceId],
        queryFn: async () => (await monitorApi.list({ perPage: 1 })).data.length > 0,
      },
      {
        queryKey: ['notifications', 'onboarding', workspaceId],
        queryFn: async () => (await notificationsApi.list()).length > 0,
      },
      {
        queryKey: ['status-pages', 'list', 'onboarding', workspaceId],
        queryFn: async () => (await statusPageApi.list({ perPage: 1 })).data.length > 0,
      },
    ].map((query) => ({ ...query, enabled: progress !== null && !hidden, staleTime: 60_000 })),
  });
  const completedMask = results.map((result) => (result.data === true ? '1' : '0')).join('');

  useEffect(() => {
    setProgress((previous) => {
      if (!previous) return previous;
      const completed = { ...previous.completed };
      let changed = false;
      onboardingSteps.forEach(({ id }, index) => {
        if (completedMask[index] === '1' && !completed[id]) {
          completed[id] = true;
          changed = true;
        }
      });
      return changed ? { ...previous, completed } : previous;
    });
  }, [completedMask]);

  useEffect(() => {
    if (!progress) return;
    localStorage.setItem(storageKey, JSON.stringify(progress));
  }, [progress, storageKey]);

  return {
    progress,
    hidden,
    update: (patch: Partial<Progress>) =>
      setProgress((previous) => (previous ? { ...previous, ...patch } : previous)),
  };
}
