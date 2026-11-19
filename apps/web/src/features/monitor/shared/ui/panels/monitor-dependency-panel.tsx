'use client';

import type { UseFormReturn } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Field } from '@statter/ui/components';
import { Combobox } from '@statter/ui/components/combobox-select';
import { monitorApi } from '@/shared/api';
import { monitorStatusOptions } from '@/entities/monitor';
import type { MonitorStatus } from '@/entities';
import type { MonitorFormValues } from '../../model/types';
import { useMonitorFieldHelpers } from '../../model/use-monitor-field-helpers';

interface MonitorDependencyPanelProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
  excludeMonitorId?: string;
}

const statusLabel: Record<MonitorStatus, string> = {
  active: 'Active — checks run',
  paused: 'Paused — history kept, checks stopped',
  disabled: 'Disabled — turned off',
};

const MonitorDependencyPanel = ({
  form,
  idPrefix,
  excludeMonitorId,
}: MonitorDependencyPanelProps) => {
  const { setField } = useMonitorFieldHelpers(form);
  const parentId = form.watch('parentId');
  const status = form.watch('status');

  const { data: monitorOptions } = useQuery({
    queryKey: ['monitors', 'parent-options'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100, sortBy: 'name', sortOrder: 'ASC' }),
    staleTime: 5 * 60 * 1000,
  });

  const parentOptions = (monitorOptions?.data ?? []).filter(
    (monitor) => monitor.id !== excludeMonitorId
  );

  return (
    <>
      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-parent-id`}
          hint="Optional upstream dependency. When the selected monitor is failing, this monitor stays suppressed and does not create a duplicate alert."
        >
          Depends on
        </FieldLabel>
        <Combobox
          id={`${idPrefix}-parent-id`}
          placeholder="None"
          emptyState="No monitors found."
          options={[
            { value: 'none', label: 'None' },
            ...parentOptions.map((monitor) => ({ value: monitor.id, label: monitor.name })),
          ]}
          value={parentId || 'none'}
          onValueChange={(value) => setField('parentId', value === 'none' ? null : value)}
        />
      </Field>

      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-status`}
          hint="Active runs checks, Paused keeps history but stops checking, Disabled turns it off."
        >
          Status
        </FieldLabel>
        <Combobox
          id={`${idPrefix}-status`}
          hideSearch
          options={monitorStatusOptions.map((option) => ({
            value: option,
            label: statusLabel[option],
          }))}
          value={status ?? 'active'}
          onValueChange={(value) => setField('status', value as MonitorStatus)}
        />
      </Field>
    </>
  );
};

export { MonitorDependencyPanel };
