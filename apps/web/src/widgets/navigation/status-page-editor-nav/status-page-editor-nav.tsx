'use client';

import { SectionFooterNav } from '@/shared/ui/section-footer-nav';

const sections = [
  { name: 'Components', segment: '' },
  { name: 'Incidents', segment: '/incidents' },
  { name: 'Branding', segment: '/branding' },
  { name: 'Domain', segment: '/domain' },
  { name: 'Access', segment: '/access' },
  { name: 'Subscribers', segment: '/subscribers' },
  { name: 'General', segment: '/general' },
];

interface StatusPageEditorNavProps {
  workspaceSlug: string;
  statusPageId: string;
}

const StatusPageEditorNav = ({ workspaceSlug, statusPageId }: StatusPageEditorNavProps) => {
  const base = `/${workspaceSlug}/status/${statusPageId}`;

  return <SectionFooterNav label="Status page sections" base={base} sections={sections} />;
};

export { StatusPageEditorNav };
