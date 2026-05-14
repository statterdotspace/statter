import type { Path, PathValue, UseFormReturn } from 'react-hook-form';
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
  dnsRecordTypeOptions,
  keywordModeOptions,
  monitorRegionOptions,
  monitorStatusOptions,
  monitorTypeOptions,
} from '@/entities/monitor';
import type { MonitorFormValues } from '../model/types';
import type {
  DnsRecordType,
  KeywordMode,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '@/entities';

interface MonitorFormFieldsProps<TFormValues extends MonitorFormValues> {
  form: UseFormReturn<TFormValues>;
  idPrefix: string;
}

const MonitorFormFields = <TFormValues extends MonitorFormValues>({
  form,
  idPrefix,
}: MonitorFormFieldsProps<TFormValues>) => {
  const setFieldValue = <TField extends keyof MonitorFormValues>(
    field: TField,
    value: MonitorFormValues[TField]
  ) => {
    form.setValue(
      field as unknown as Path<TFormValues>,
      value as PathValue<TFormValues, Path<TFormValues>>,
      {
        shouldDirty: true,
        shouldValidate: true,
      }
    );
  };

  const typeValue = form.watch('type' as Path<TFormValues>) as MonitorType;
  const regionValue = form.watch('region' as Path<TFormValues>) as MonitorRegion;
  const statusValue = form.watch('status' as Path<TFormValues>) as MonitorStatus;
  const configValue = (form.watch('config' as Path<TFormValues>) ?? {}) as Record<string, unknown>;

  const isHttp = typeValue === 'http' || typeValue === 'https';
  const isTcp = typeValue === 'tcp';
  const isDns = typeValue === 'dns';
  const isSsl = typeValue === 'ssl';
  const isPing = typeValue === 'ping';

  const setConfigField = (key: string, value: unknown) => {
    form.setValue(
      'config' as Path<TFormValues>,
      { ...configValue, [key]: value } as PathValue<TFormValues, Path<TFormValues>>,
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const handleTypeChange = (nextType: MonitorType) => {
    setFieldValue('type', nextType);
    // reset per-type fields so зайві не летять на бек
    form.setValue(
      'config' as Path<TFormValues>,
      {} as PathValue<TFormValues, Path<TFormValues>>,
      { shouldDirty: true, shouldValidate: false }
    );
    if (nextType !== 'http' && nextType !== 'https') {
      setFieldValue('url', '');
      setFieldValue('expectedStatus', undefined);
    }
    if (nextType === 'ssl') {
      form.setValue(
        'config' as Path<TFormValues>,
        { port: 443, warnDays: 30 } as PathValue<TFormValues, Path<TFormValues>>,
        { shouldDirty: true, shouldValidate: false }
      );
    }
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          placeholder="Name"
          {...form.register('name' as Path<TFormValues>)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-description`}>Description</Label>
        <Input
          id={`${idPrefix}-description`}
          placeholder="Description"
          {...form.register('description' as Path<TFormValues>)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-type`}>Type</Label>
        <Select
          items={Object.fromEntries(monitorTypeOptions.map((type) => [type, type.toUpperCase()]))}
          value={typeValue}
          onValueChange={(value) => {
            if (value) {
              handleTypeChange(value as MonitorType);
            }
          }}
        >
          <SelectTrigger id={`${idPrefix}-type`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {monitorTypeOptions.map((type) => (
                <SelectItem key={type} value={type}>
                  {type.toUpperCase()}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {isHttp && (
        <>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-url`}>URL</Label>
            <Input
              id={`${idPrefix}-url`}
              placeholder="https://example.com"
              {...form.register('url' as Path<TFormValues>)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-expected-status`}>Expected status</Label>
            <Input
              id={`${idPrefix}-expected-status`}
              type="number"
              placeholder="200"
              {...form.register('expectedStatus' as Path<TFormValues>, { valueAsNumber: true })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-keyword`}>Keyword (optional)</Label>
            <Input
              id={`${idPrefix}-config-keyword`}
              placeholder="Text that must (or must not) appear in the response body"
              value={(configValue.keyword as string) ?? ''}
              onChange={(e) => setConfigField('keyword', e.target.value)}
            />
          </div>
          {typeof configValue.keyword === 'string' && configValue.keyword.length > 0 && (
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${idPrefix}-config-keyword-mode`}>Keyword mode</Label>
              <Select
                items={Object.fromEntries(keywordModeOptions.map((opt) => [opt.value, opt.label]))}
                value={(configValue.keywordMode as string) ?? 'contains'}
                onValueChange={(value) =>
                  value && setConfigField('keywordMode', value as KeywordMode)
                }
              >
                <SelectTrigger id={`${idPrefix}-config-keyword-mode`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {keywordModeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}
        </>
      )}

      {(isTcp || isPing) && (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${idPrefix}-config-host`}>Host</Label>
          <Input
            id={`${idPrefix}-config-host`}
            placeholder="example.com"
            value={(configValue.host as string) ?? ''}
            onChange={(e) => setConfigField('host', e.target.value)}
          />
        </div>
      )}

      {isTcp && (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${idPrefix}-config-port`}>Port</Label>
          <Input
            id={`${idPrefix}-config-port`}
            type="number"
            placeholder="443"
            value={(configValue.port as number) ?? ''}
            onChange={(e) =>
              setConfigField('port', e.target.value === '' ? undefined : Number(e.target.value))
            }
          />
        </div>
      )}

      {isDns && (
        <>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-hostname`}>Hostname</Label>
            <Input
              id={`${idPrefix}-config-hostname`}
              placeholder="example.com"
              value={(configValue.hostname as string) ?? ''}
              onChange={(e) => setConfigField('hostname', e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-record-type`}>Record type</Label>
            <Select
              items={Object.fromEntries(dnsRecordTypeOptions.map((rt) => [rt, rt]))}
              value={(configValue.recordType as string) ?? undefined}
              onValueChange={(value) => value && setConfigField('recordType', value as DnsRecordType)}
            >
              <SelectTrigger id={`${idPrefix}-config-record-type`} className="w-full">
                <SelectValue placeholder="Select record type" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {dnsRecordTypeOptions.map((rt) => (
                    <SelectItem key={rt} value={rt}>
                      {rt}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-expected-value`}>Expected value (optional)</Label>
            <Input
              id={`${idPrefix}-config-expected-value`}
              placeholder="1.2.3.4"
              value={(configValue.expectedValue as string) ?? ''}
              onChange={(e) => setConfigField('expectedValue', e.target.value)}
            />
          </div>
        </>
      )}

      {isSsl && (
        <>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-host`}>Host</Label>
            <Input
              id={`${idPrefix}-config-host`}
              placeholder="example.com"
              value={(configValue.host as string) ?? ''}
              onChange={(e) => setConfigField('host', e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-port`}>Port</Label>
            <Input
              id={`${idPrefix}-config-port`}
              type="number"
              placeholder="443"
              value={(configValue.port as number) ?? 443}
              onChange={(e) =>
                setConfigField('port', e.target.value === '' ? undefined : Number(e.target.value))
              }
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-config-warn-days`}>Warn days before expiry</Label>
            <Input
              id={`${idPrefix}-config-warn-days`}
              type="number"
              placeholder="30"
              value={(configValue.warnDays as number) ?? 30}
              onChange={(e) =>
                setConfigField('warnDays', e.target.value === '' ? undefined : Number(e.target.value))
              }
            />
          </div>
        </>
      )}

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-region`}>Region</Label>
        <Select
          items={Object.fromEntries(
            monitorRegionOptions.map((region) => [region, region.toUpperCase()])
          )}
          value={regionValue}
          onValueChange={(value) => {
            if (value) {
              setFieldValue('region', value as MonitorRegion);
            }
          }}
        >
          <SelectTrigger id={`${idPrefix}-region`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {monitorRegionOptions.map((region) => (
                <SelectItem key={region} value={region}>
                  {region.toUpperCase()}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-status`}>Status</Label>
        <Select
          items={Object.fromEntries(monitorStatusOptions.map((status) => [status, status]))}
          value={statusValue}
          onValueChange={(value) => {
            if (value) {
              setFieldValue('status', value as MonitorStatus);
            }
          }}
        >
          <SelectTrigger id={`${idPrefix}-status`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {monitorStatusOptions.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-interval`}>Interval seconds</Label>
        <Input
          id={`${idPrefix}-interval`}
          type="number"
          placeholder="Interval seconds"
          {...form.register('intervalSeconds' as Path<TFormValues>, { valueAsNumber: true })}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-timeout`}>Timeout ms</Label>
        <Input
          id={`${idPrefix}-timeout`}
          type="number"
          placeholder="Timeout ms"
          {...form.register('timeoutMs' as Path<TFormValues>, { valueAsNumber: true })}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-slo-target`}>SLO target %</Label>
        <Input
          id={`${idPrefix}-slo-target`}
          type="number"
          step="0.01"
          min={0}
          max={100}
          placeholder="99.9"
          {...form.register('sloTargetPct' as Path<TFormValues>, { valueAsNumber: true })}
        />
      </div>
    </>
  );
};

export { MonitorFormFields };
