'use client';

import type { StatusPageVisibility } from '@/entities/status-page';
import {
  PlanGate,
  upgradeHint,
  useStatusPageAccess,
  useStatusPageCapabilities,
} from '@/features/status-page';
import { SettingsChoice, SettingsSection } from '@/shared/ui/settings-layout';
import { Globe, KeyRound, Network } from 'lucide-react';

const OPTIONS: Array<{
  value: StatusPageVisibility;
  label: string;
  description: string;
  icon: typeof Globe;
  capability?: 'passwordProtection' | 'ipRestriction';
}> = [
  {
    value: 'public',
    label: 'Public',
    description: 'Anyone with the link can view the page.',
    icon: Globe,
  },
  {
    value: 'password',
    label: 'Password protected',
    description: 'Visitors enter a shared password once per browser.',
    icon: KeyRound,
    capability: 'passwordProtection',
  },
  {
    value: 'ip_restricted',
    label: 'IP restricted',
    description: 'Only approved networks can load the page.',
    icon: Network,
    capability: 'ipRestriction',
  },
];

interface VisibilitySectionProps {
  form: ReturnType<typeof useStatusPageAccess>['form'];
  capabilities: ReturnType<typeof useStatusPageCapabilities>['capabilities'];
}

const VisibilitySection = ({ form, capabilities }: VisibilitySectionProps) => {
  const visibility = form.watch('visibility');

  return (
    <SettingsSection
      title="Who can see this page"
      description="Restricted pages still collect uptime history — only viewing is gated."
    >
      {OPTIONS.map((option) => {
        const locked = option.capability ? !capabilities?.[option.capability] : false;

        return (
          <PlanGate
            key={option.value}
            variant="inline"
            className="pr-3"
            plan={option.capability ? upgradeHint(capabilities, option.capability) : null}
            title={option.label}
            description={option.description}
          >
            <SettingsChoice
              icon={option.icon}
              label={option.label}
              description={option.description}
              selected={visibility === option.value}
              disabled={locked}
              onSelect={() => form.setValue('visibility', option.value, { shouldDirty: true })}
            />
          </PlanGate>
        );
      })}
    </SettingsSection>
  );
};

export { VisibilitySection };
