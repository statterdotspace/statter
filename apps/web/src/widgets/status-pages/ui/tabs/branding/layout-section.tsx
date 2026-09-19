'use client';

import type { StatusPageLayout } from '@/entities/status-page';
import { LAYOUT_DESCRIPTION, LAYOUT_LABEL } from '@/entities/status-page';
import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { cn } from '@/shared/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';

interface LayoutSectionProps {
  form: ReturnType<typeof useStatusPageBranding>['form'];
  capabilities: ReturnType<typeof useStatusPageBranding>['capabilities'];
}

const LayoutSection = ({ form, capabilities }: LayoutSectionProps) => {
  const canLayout = capabilities?.layoutPresets ?? false;
  const LAYOUTS: StatusPageLayout[] = ['simple', 'cards', 'compact'];
  return (
    <PlanGate
      plan={upgradeHint(capabilities, 'layoutPresets')}
      title="Page style"
      description="Choose a layout that fits how you present your services."
    >
      <Card>
        <CardHeader>
          <CardTitle>Page style</CardTitle>
          <CardDescription>How components are laid out on the public page.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid gap-2 sm:grid-cols-3">
            {LAYOUTS.map((layout) => {
              const isActive = form.watch('layout') === layout;

              return (
                <button
                  key={layout}
                  type="button"
                  disabled={!canLayout}
                  onClick={() => form.setValue('layout', layout, { shouldDirty: true })}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-colors',
                    isActive ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
                    !canLayout && 'cursor-not-allowed opacity-60'
                  )}
                >
                  <span className="text-sm font-medium">{LAYOUT_LABEL[layout]}</span>
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {LAYOUT_DESCRIPTION[layout]}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </PlanGate>
  );
};

export { LayoutSection };
