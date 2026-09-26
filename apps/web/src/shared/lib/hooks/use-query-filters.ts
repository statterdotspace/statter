'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useRef } from 'react';

type FilterValues<Key extends string> = Record<Key, string | undefined>;

interface UseQueryFiltersOptions<Key extends string> {
  keys: readonly Key[];
}

export interface UseQueryFiltersResult<Key extends string> {
  values: FilterValues<Key>;
  setValue: (key: Key, value: string | undefined) => void;
  setValues: (patch: Partial<FilterValues<Key>>) => void;
  reset: () => void;
}

export function useQueryFilters<Key extends string>({
  keys,
}: UseQueryFiltersOptions<Key>): UseQueryFiltersResult<Key> {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.toString();

  const queryRef = useRef(currentQuery);
  queryRef.current = currentQuery;

  const values = useMemo(() => {
    const params = new URLSearchParams(currentQuery);
    return keys.reduce((acc, key) => {
      acc[key] = params.get(key) ?? undefined;
      return acc;
    }, {} as FilterValues<Key>);
    // `keys` is a stable definition supplied by the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuery]);

  const setValues = useCallback(
    (patch: Partial<FilterValues<Key>>) => {
      const params = new URLSearchParams(queryRef.current);
      for (const [key, value] of Object.entries(patch) as [Key, string | undefined][]) {
        if (value === undefined || value === '') {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      const nextQuery = params.toString();
      if (nextQuery === queryRef.current) return;

      queryRef.current = nextQuery;
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
    },
    [router, pathname]
  );

  const setValue = useCallback(
    (key: Key, value: string | undefined) =>
      setValues({ [key]: value } as Partial<FilterValues<Key>>),
    [setValues]
  );

  const reset = useCallback(
    () => setValues(Object.fromEntries(keys.map((key) => [key, undefined])) as FilterValues<Key>),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setValues]
  );

  return { values, setValue, setValues, reset };
}
