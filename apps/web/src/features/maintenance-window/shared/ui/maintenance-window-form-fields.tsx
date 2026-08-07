'use client';

import type { UseFormReturn } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import type { CreateMaintenanceWindowForm } from '@/entities/maintenance-window';
import type { Monitor } from '@/entities';
import { monitorApi } from '@/shared/api';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  MaintenanceSchedulePicker,
  type ScheduleValue,
} from '../../create-maintenance-window/ui/maintenance-schedule-picker';

const ALL_MONITORS_VALUE = '__all__';

interface MaintenanceWindowFormFieldsProps {
  form: UseFormReturn<CreateMaintenanceWindowForm>;
  idPrefix: string;
}

export const MaintenanceWindowFormFields = ({
  form,
  idPrefix,
}: MaintenanceWindowFormFieldsProps) => {
  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'for-maintenance-select'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100 }),
  });
  const monitors: Monitor[] = monitorsQuery.data?.data ?? [];

  const monitorId = form.watch('monitorId');
  const values = form.watch();

  const schedule: ScheduleValue = {
    recurrence: values.recurrence,
    startsAt: values.startsAt,
    endsAt: values.endsAt,
    anchorDate: values.anchorDate,
    startTime: values.startTime,
    endTime: values.endTime,
    interval: values.interval,
    weekdays: values.weekdays,
    monthDay: values.monthDay,
  };

  const handleScheduleChange = (next: ScheduleValue) => {
    const opts = { shouldDirty: true, shouldValidate: true } as const;
    form.setValue('recurrence', next.recurrence, opts);
    form.setValue('startsAt', next.startsAt, opts);
    form.setValue('endsAt', next.endsAt, opts);
    form.setValue('anchorDate', next.anchorDate, opts);
    form.setValue('startTime', next.startTime, opts);
    form.setValue('endTime', next.endTime, opts);
    form.setValue('interval', next.interval, opts);
    form.setValue('weekdays', next.weekdays, opts);
    form.setValue('monthDay', next.monthDay, opts);
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          placeholder="Weekly DB migration"
          {...form.register('name')}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-description`}>Description</Label>
        <Input
          id={`${idPrefix}-description`}
          placeholder="Optional notes"
          {...form.register('description')}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-monitor`}>Scope</Label>
        <Select
          items={{
            [ALL_MONITORS_VALUE]: 'All monitors in workspace',
            ...Object.fromEntries(monitors.map((m) => [m.id, m.name])),
          }}
          value={monitorId ? monitorId : ALL_MONITORS_VALUE}
          onValueChange={(v) => {
            if (!v) return;
            const next = v === ALL_MONITORS_VALUE ? '' : v;
            form.setValue('monitorId', next, { shouldDirty: true, shouldValidate: true });
          }}
        >
          <SelectTrigger id={`${idPrefix}-monitor`} className="w-full">
            <SelectValue placeholder="All monitors in workspace" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_MONITORS_VALUE}>All monitors in workspace</SelectItem>
              {monitors.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-schedule`}>Schedule</Label>
        <MaintenanceSchedulePicker
          id={`${idPrefix}-schedule`}
          value={schedule}
          onChange={handleScheduleChange}
        />
      </div>
    </>
  );
};
