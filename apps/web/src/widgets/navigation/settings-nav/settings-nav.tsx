'use client';

import { useMemberSelection } from '@/features/workspace/member-selection/member-selection';
import { SectionFooterNav } from '@/shared/ui/section-footer-nav';

const sections = [
  { name: 'General', segment: '' },
  { name: 'Members', segment: '/members' },
  { name: 'Notifications', segment: '/notifications' },
  { name: 'Alerting', segment: '/alerting' },
  { name: 'API keys', segment: '/api-keys' },
  { name: 'Billing', segment: '/billing' },
  { name: 'Profile', segment: '/profile' },
];

interface SettingsNavProps {
  workspaceSlug: string;
}

const SettingsNav = ({ workspaceSlug }: SettingsNavProps) => {
  const selection = useMemberSelection();
  const base = `/${workspaceSlug}/settings`;

  return <SectionFooterNav label="Settings sections" base={base} sections={sections} selection={{ count: selection.selected.size, onClear: selection.clear, onDelete: selection.removeSelected, isDeleting: selection.isDeleting }} />;
};

export { SettingsNav };
