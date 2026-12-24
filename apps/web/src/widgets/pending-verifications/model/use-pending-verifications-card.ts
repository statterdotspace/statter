'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { userApi } from '@/shared/api';
import { useDeploymentMode, useInstanceConfig } from '@/entities/instance';
import { usePendingVerifications } from '@/entities/pending-verification';

const TICK_MS = 1000;

const formatRemaining = (expiresAt: string, now: number): string => {
  const seconds = Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Elsewhere the card (and its polling) stays off. */
const usePendingVerificationsCard = () => {
  const { isCloud } = useDeploymentMode();
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const { mailConfigured } = useInstanceConfig({ enabled: !isCloud });
  const userQuery = useQuery({ queryKey: ['user-me'], queryFn: () => userApi.getMe() });
  const isVisible = !isCloud && !mailConfigured && userQuery.data?.role === 'ADMIN';

  const query = usePendingVerifications({ enabled: isVisible });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isVisible) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [isVisible]);

  const items = (query.data ?? [])
    .filter((entry) => new Date(entry.expiresAt).getTime() > now)
    .map((entry) => ({ ...entry, remaining: formatRemaining(entry.expiresAt, now) }));

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Code copied.');
    } catch {
      toast.error('Could not copy the code.');
    }
  };

  return {
    isVisible,
    settingsHref: `/${workspaceSlug}/settings/instance`,
    items,
    isLoading: query.isLoading,
    isRefreshing: query.isFetching,
    refresh: () => query.refetch(),
    copyCode,
  };
};

export { usePendingVerificationsCard };
