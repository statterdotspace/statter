'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Field, FieldError } from '@statter/ui/components';
import type { MonitorFormValues } from '../../model/types';
import { useMonitorFieldHelpers } from '../../model/use-monitor-field-helpers';

interface MonitorReliabilityPanelProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
}

const MonitorReliabilityPanel = ({ form, idPrefix }: MonitorReliabilityPanelProps) => {
  const { getError } = useMonitorFieldHelpers(form);
  const isHeartbeat = form.watch('type') === 'heartbeat';

  return (
    <>
      {!isHeartbeat && (
        <>
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-timeout`}
              hint="How long we wait for a response before marking the check as failed, in milliseconds (100–120000)."
            >
              Timeout (ms)
            </FieldLabel>
            <Input
              id={`${idPrefix}-timeout`}
              type="number"
              min={100}
              max={120000}
              placeholder="10000"
              aria-invalid={Boolean(getError('timeoutMs'))}
              {...form.register('timeoutMs', { valueAsNumber: true })}
            />
            <FieldError>{getError('timeoutMs')}</FieldError>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel
                htmlFor={`${idPrefix}-failure-threshold`}
                hint="How many consecutive failed checks confirm an incident (2–5)."
              >
                Failures to open
              </FieldLabel>
              <Input
                id={`${idPrefix}-failure-threshold`}
                type="number"
                min={2}
                max={5}
                placeholder="3"
                aria-invalid={Boolean(getError('failureThreshold'))}
                {...form.register('failureThreshold', { valueAsNumber: true })}
              />
              <FieldError>{getError('failureThreshold')}</FieldError>
            </Field>

            <Field>
              <FieldLabel
                htmlFor={`${idPrefix}-recovery-threshold`}
                hint="How many consecutive healthy checks confirm recovery (2–5)."
              >
                Successes to close
              </FieldLabel>
              <Input
                id={`${idPrefix}-recovery-threshold`}
                type="number"
                min={2}
                max={5}
                placeholder="3"
                aria-invalid={Boolean(getError('recoveryThreshold'))}
                {...form.register('recoveryThreshold', { valueAsNumber: true })}
              />
              <FieldError>{getError('recoveryThreshold')}</FieldError>
            </Field>
          </div>
        </>
      )}

      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-slo-target`}
          hint="Your target uptime percentage. Used to compute the SLO / error budget."
        >
          SLO target %
        </FieldLabel>
        <Input
          id={`${idPrefix}-slo-target`}
          type="number"
          min={0}
          max={100}
          step={0.1}
          placeholder="99.9"
          aria-invalid={Boolean(getError('sloTargetPct'))}
          {...form.register('sloTargetPct', { valueAsNumber: true })}
        />
        <FieldError>{getError('sloTargetPct')}</FieldError>
      </Field>
    </>
  );
};

export { MonitorReliabilityPanel };
