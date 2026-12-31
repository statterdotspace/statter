'use client';

import { Globe, Info } from 'lucide-react';
import { Combobox } from '@statter/ui/components/combobox-select';
import { Skeleton } from '@statter/ui/components/skeleton';
import { FieldLabel } from '@statter/ui/components/field-label';
import { cn } from '@/shared/lib/utils';
import { pluralize } from '../../shared/lib/describe';
import { AlertingSectionHeader } from '../../shared/ui/alerting-section';
import {
  useConfirmationPolicy,
  type ConfirmationPolicyValue,
} from '../model/use-confirmation-policy';

/**
 * Multi-region confirmation rule. One region seeing a failure is often the
 * route to that region, not the service — this is where a workspace says how
 * many must agree before anyone's phone rings.
 */
const ConfirmationPolicyCard = () => {
  const policy = useConfirmationPolicy();

  return (
    <section className="flex flex-col gap-4">
      <AlertingSectionHeader
        title="Failure confirmation"
        description="Avoid false alarms: a monitor is checked from several regions, and an incident only opens once enough of them see it failing."
      />

      <div className="grid gap-6 rounded-lg border border-border bg-background p-4 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex flex-col gap-3">
          <div className="flex max-w-xs flex-col gap-1.5">
            <FieldLabel
              htmlFor="confirmation-policy"
              hint="Never more than a monitor is actually checked from — a monitor with fewer regions needs all of them."
            >
              Regions that must agree
            </FieldLabel>
            {policy.isLoading ? (
              <Skeleton className="h-8 w-full" />
            ) : (
              <Combobox
                id="confirmation-policy"
                options={policy.options}
                value={policy.value}
                disabled={policy.isSaving || policy.isSingleRegionPlan}
                hideSearch
                onValueChange={(value) => policy.save(value as ConfirmationPolicyValue)}
              />
            )}
          </div>

          <p className="text-sm text-muted-foreground">{policy.description}</p>

          {policy.isSingleRegionPlan ? (
            <p className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              Your plan checks each monitor from one region, so there is nothing to confirm yet —
              every failure opens an incident. Multi-region monitoring is available on the Business
              plan.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col justify-center gap-3 rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-medium text-muted-foreground">Example</p>
          <div className="flex items-center gap-2" aria-hidden>
            {Array.from({ length: policy.example.regions }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  'flex size-7 items-center justify-center rounded-full border',
                  index < policy.example.needed
                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                    : 'border-border bg-background text-muted-foreground'
                )}
              >
                <Globe className="size-3.5" />
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            A monitor checked from {pluralize(policy.example.regions, 'region')} opens an incident
            when{' '}
            <span className="font-medium text-foreground/80">
              {policy.example.needed === policy.example.regions && policy.example.regions > 1
                ? 'all of them'
                : pluralize(policy.example.needed, 'region')}
            </span>{' '}
            {policy.example.needed === 1 ? 'sees' : 'see'} it failing
            {policy.isAutomatic ? ' (automatic rule)' : ''}.
          </p>
        </div>
      </div>
    </section>
  );
};

export { ConfirmationPolicyCard };
