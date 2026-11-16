'use client';

import { createContext, useContext, useMemo } from 'react';
import { createDateFormatter, resolveTimezone, type DateFormatter } from './format';

const TimezoneContext = createContext<string | null>(null);

interface TimezoneProviderProps {
  /** The signed-in user's IANA zone. Falsy or unknown → the browser's zone. */
  timezone: string | null | undefined;
  children: React.ReactNode;
}

/**
 * Holds the zone every date in the tree is rendered in. Mounted once per app
 * shell from the current user's profile preference; anything rendered outside
 * it (public status pages, the auth screens) falls back to the browser's zone.
 */
const TimezoneProvider = ({ timezone, children }: TimezoneProviderProps) => {
  const resolved = useMemo(() => resolveTimezone(timezone), [timezone]);

  return <TimezoneContext.Provider value={resolved}>{children}</TimezoneContext.Provider>;
};

/** The zone dates should be rendered in here. */
const useTimezone = (): string => {
  const timezone = useContext(TimezoneContext);
  return resolveTimezone(timezone);
};

/**
 * The formatter bound to the current user's zone — the one thing components
 * need to render a date.
 */
const useDateFormatter = (): DateFormatter => {
  const timezone = useTimezone();
  return useMemo(() => createDateFormatter(timezone), [timezone]);
};

export { TimezoneProvider, useTimezone, useDateFormatter };
