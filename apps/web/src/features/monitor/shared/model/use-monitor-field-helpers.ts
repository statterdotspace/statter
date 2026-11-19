'use client';

import type { FieldPath, FieldPathValue, UseFormReturn } from 'react-hook-form';
import { isString } from '@statter/utils';
import type { MonitorConfig } from '@/entities';
import type { MonitorFormValues } from './types';

export type MonitorFieldName = FieldPath<MonitorFormValues>;

export const useMonitorFieldHelpers = (form: UseFormReturn<MonitorFormValues>) => {
  const config = (form.watch('config') ?? {}) as Record<string, unknown>;

  const getError = (name: MonitorFieldName): string | undefined => {
    const message = form.getFieldState(name, form.formState).error?.message;
    return isString(message) ? message : undefined;
  };

  const setField = <TName extends MonitorFieldName>(
    name: TName,
    value: FieldPathValue<MonitorFormValues, TName>
  ) => form.setValue(name, value, { shouldDirty: true, shouldValidate: true });

  const setConfigField = (key: string, value: unknown) =>
    setField('config', { ...config, [key]: value } as MonitorConfig);

  const numberOrUndefined = (input: HTMLInputElement) =>
    input.value === '' ? undefined : input.valueAsNumber;

  return { config, getError, setField, setConfigField, numberOrUndefined };
};
