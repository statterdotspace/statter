'use client';

import { usePathname } from 'next/navigation';

const STATUS_PAGE_SECTIONS = [
  { name: 'Components', segment: '' },
  { name: 'Incidents', segment: '/incidents' },
  { name: 'Branding', segment: '/branding' },
  { name: 'Domain', segment: '/domain' },
  { name: 'Access', segment: '/access' },
  { name: 'Subscribers', segment: '/subscribers' },
  { name: 'General', segment: '/general' },
] as const;

/** The editor's section tabs, one per route under `/status/[statusPageId]`. */
export const useStatusPageEditorNav = (workspaceSlug: string, statusPageId: string) => {
  const pathname = usePathname();
  const base = `/${workspaceSlug}/status/${statusPageId}`;

  return STATUS_PAGE_SECTIONS.map(({ name, segment }) => {
    const href = `${base}${segment}`;

    return {
      name,
      href,
      isActive: segment ? pathname.startsWith(href) : pathname === base,
    };
  });
};
