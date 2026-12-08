'use client';

import type { UseFormReturn } from 'react-hook-form';
import type { MonitorConfig } from '@/entities';
import type { MonitorFormValues } from './types';
import { useMonitorFieldHelpers } from './use-monitor-field-helpers';

export const useDatabasePasswordField = (form: UseFormReturn<MonitorFormValues>) => {
  const { config, setField } = useMonitorFieldHelpers(form);

  const initial = form.formState.defaultValues;
  const isSameTarget =
    form.watch('type') === initial?.type &&
    config.host === initial?.config?.host &&
    config.port === initial?.config?.port;
  const hasStoredPassword = config.hasPassword === true && isSameTarget;
  const isRemoving = config.password === null;
  const value = typeof config.password === 'string' ? config.password : '';

  const change = (next: string) => {
    const rest = { ...config };
    delete rest.password;
    setField('config', (next === '' ? rest : { ...rest, password: next }) as MonitorConfig);
  };

  const remove = () => setField('config', { ...config, password: null } as MonitorConfig);

  const placeholder = isRemoving
    ? 'Password will be removed'
    : hasStoredPassword
      ? '•••••••• (unchanged)'
      : config.hasPassword === true
        ? 'Re-enter for the new host'
        : 'Optional';

  return {
    value,
    placeholder,
    canRemove: hasStoredPassword && !isRemoving && value === '',
    isRemoving,
    change,
    remove,
    undoRemove: () => change(''),
  };
};
