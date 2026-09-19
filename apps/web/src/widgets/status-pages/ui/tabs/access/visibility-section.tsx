'use client';

import type { StatusPageVisibility } from '@/entities/status-page';
import {
  PlanGate,
  upgradeHint,
  useStatusPageAccess,
  useStatusPageCapabilities,
} from '@/features/status-page';
import { cn } from '@/shared/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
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
    <Card>
      <CardHeader>
        <CardTitle>Who can see this page</CardTitle>
        <CardDescription>
          Restricted pages still collect uptime history — only viewing is gated.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-2">
          {OPTIONS.map((option) => {
            const locked = option.capability ? !capabilities?.[option.capability] : false;
            const Icon = option.icon;
            const isActive = visibility === option.value;

            return (
              <PlanGate
                key={option.value}
                plan={option.capability ? upgradeHint(capabilities, option.capability) : null}
                title={option.label}
                description={option.description}
              >
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => form.setValue('visibility', option.value, { shouldDirty: true })}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    isActive ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
                    locked && 'cursor-not-allowed opacity-60'
                  )}
                >
                  <Icon className="mt-0.5 size-4 shrink-0" />
                  <span className="flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {option.label}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {option.description}
                    </span>
                  </span>
                </button>
              </PlanGate>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export { VisibilitySection };
