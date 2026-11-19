'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Field, Switch } from '@statter/ui/components';
import { Combobox } from '@statter/ui/components/combobox-select';
import { latencyBudgetPercentileOptions } from '@/entities/monitor';
import type { LatencyBudget } from '@/entities';
import type { MonitorFormValues } from '../../model/types';
import { useMonitorFieldHelpers } from '../../model/use-monitor-field-helpers';

interface MonitorLatencyPanelProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
}

const DEFAULT_BUDGET: NonNullable<LatencyBudget> = {
  enabled: true,
  percentile: 95,
  thresholdMs: 1000,
  forConsecutiveChecks: 3,
};

const MonitorLatencyPanel = ({ form, idPrefix }: MonitorLatencyPanelProps) => {
  const { setField } = useMonitorFieldHelpers(form);
  const latencyBudget = form.watch('latencyBudget');
  const enabled = Boolean(latencyBudget?.enabled);

  const patch = (changes: Partial<NonNullable<LatencyBudget>>) =>
    setField('latencyBudget', { ...DEFAULT_BUDGET, ...latencyBudget, ...changes });

  return (
    <>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-input px-3 py-2.5">
        <FieldLabel
          htmlFor={`${idPrefix}-latency-enabled`}
          hint="When the ceiling is broken this many checks in a row, an incident opens and notifies exactly as a hard failure would."
        >
          Enforce a latency budget
        </FieldLabel>
        <Switch
          id={`${idPrefix}-latency-enabled`}
          checked={enabled}
          onCheckedChange={(checked) =>
            setField(
              'latencyBudget',
              checked ? { ...DEFAULT_BUDGET, ...latencyBudget, enabled: true } : null
            )
          }
        />
      </div>

      {enabled && latencyBudget ? (
        <div className="grid grid-cols-3 gap-3">
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-latency-percentile`}>Percentile</FieldLabel>
            <Combobox
              id={`${idPrefix}-latency-percentile`}
              hideSearch
              options={latencyBudgetPercentileOptions.map((option) => ({
                value: String(option),
                label: `p${option}`,
              }))}
              value={String(latencyBudget.percentile)}
              onValueChange={(value) =>
                patch({ percentile: Number(value) as NonNullable<LatencyBudget>['percentile'] })
              }
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${idPrefix}-latency-threshold`}>Ceiling (ms)</FieldLabel>
            <Input
              id={`${idPrefix}-latency-threshold`}
              type="number"
              min={1}
              max={120000}
              value={latencyBudget.thresholdMs}
              onChange={(event) => patch({ thresholdMs: event.target.valueAsNumber || 0 })}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${idPrefix}-latency-checks`}>Checks in a row</FieldLabel>
            <Input
              id={`${idPrefix}-latency-checks`}
              type="number"
              min={1}
              max={20}
              value={latencyBudget.forConsecutiveChecks}
              onChange={(event) => patch({ forConsecutiveChecks: event.target.valueAsNumber || 0 })}
            />
          </Field>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Off — only hard failures open an incident for this monitor.
        </p>
      )}
    </>
  );
};

export { MonitorLatencyPanel };
