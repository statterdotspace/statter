'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useInstanceConfig } from '@/entities/instance';
import { getLicenseBanner, useLicenseStatus } from '@/entities/license';
import { useDateFormatter } from '@/shared/lib/date';

const LICENSE_BANNER_STALE_TIME_MS = 5 * 60_000;
const STORAGE_PREFIX = 'statter:license-banner:v1:';

/** Errors only go away for the current session; softer notices stay dismissed. */
const getStorage = (severity: string) =>
  severity === 'error' ? window.sessionStorage : window.localStorage;

const readDismissed = (severity: string, key: string) => {
  try {
    return getStorage(severity).getItem(STORAGE_PREFIX + key) === '1';
  } catch {
    return false;
  }
};

export const useLicenseBanner = (isAdmin: boolean) => {
  const { config } = useInstanceConfig();
  const formatter = useDateFormatter();
  const enabled = isAdmin && config.deploymentMode === 'self-hosted';

  const query = useLicenseStatus({
    enabled,
    staleTime: LICENSE_BANNER_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    silent: true,
  });

  const banner = useMemo(
    () => (enabled && query.data ? getLicenseBanner(query.data, (v) => formatter.date(v)) : null),
    [enabled, query.data, formatter]
  );

  /** Tied to the banner key, so a changed state never inherits an old answer. */
  const [checked, setChecked] = useState<{ key: string; dismissed: boolean } | null>(null);

  useEffect(() => {
    if (!banner) return;
    setChecked({
      key: banner.dismissKey,
      dismissed: readDismissed(banner.severity, banner.dismissKey),
    });
  }, [banner]);

  const dismiss = useCallback(() => {
    if (!banner) return;
    try {
      getStorage(banner.severity).setItem(STORAGE_PREFIX + banner.dismissKey, '1');
    } catch {
      /* storage unavailable: dismiss for this page load only */
    }
    setChecked({ key: banner.dismissKey, dismissed: true });
  }, [banner]);

  const visible = banner && checked?.key === banner.dismissKey && !checked.dismissed;

  return { banner: visible ? banner : null, dismiss };
};
