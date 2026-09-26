import type { Path, PathValue, UseFormReturn } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { monitorApi } from '@/shared/api';
import {
  dnsRecordTypeOptions,
  keywordModeOptions,
  latencyBudgetPercentileOptions,
  monitorEnvironmentLabel,
  monitorEnvironmentOptions,
  monitorRegionOptions,
  monitorStatusOptions,
  monitorTypeOptions,
} from '@/entities/monitor';
import type { MonitorFormValues } from '../model/types';
import type {
  DnsRecordType,
  KeywordMode,
  LatencyBudget,
  MonitorEnvironment,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '@/entities';
import { SitePreview } from './site-preview';
import { Checkbox, Label } from '@statter/ui/components';
import { TagPicker } from '@/features/tag';

interface MonitorFormFieldsProps<TFormValues extends MonitorFormValues> {
  form: UseFormReturn<TFormValues>;
  idPrefix: string;
  excludeMonitorId?: string;
}

const MonitorFormFields = <TFormValues extends MonitorFormValues>({
  form,
  idPrefix,
  excludeMonitorId,
}: MonitorFormFieldsProps<TFormValues>) => {
  // `form.watch` loses the concrete type through the generic, so these are read
  // once here with an explicit cast rather than at every use site.
  const latencyBudget = form.watch('latencyBudget' as Path<TFormValues>) as
    | LatencyBudget
    | null
    | undefined;
  const environment = form.watch('environment' as Path<TFormValues>) as
    | MonitorEnvironment
    | undefined;
  const parentIdValue =
    (form.watch('parentId' as Path<TFormValues>) as string | null | undefined) ?? '';
  const tags = (form.watch('tags' as Path<TFormValues>) as string[] | undefined) ?? [];

  const { data: monitorOptions } = useQuery({
    queryKey: ['monitors', 'parent-options'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100, sortBy: 'name', sortOrder: 'ASC' }),
    staleTime: 5 * 60 * 1000,
  });

  const parentOptions = (monitorOptions?.data ?? []).filter(
    (monitor) => monitor.id !== excludeMonitorId
  );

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
  const urlValue = form.watch('url' as Path<TFormValues>) as string | undefined;
  const configValue = (form.watch('config' as Path<TFormValues>) ?? {}) as Record<string, unknown>;

  const isHttp = typeValue === 'http' || typeValue === 'https';
  const isTcp = typeValue === 'tcp';
  const isDns = typeValue === 'dns';
  const isSsl = typeValue === 'ssl';
  const isPing = typeValue === 'ping';

  // What to feed the live preview: the URL for http(s), otherwise the configured host/hostname.
  const previewTarget = isHttp
    ? urlValue
    : ((configValue.hostname as string) ?? (configValue.host as string) ?? '');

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
    form.setValue('config' as Path<TFormValues>, {} as PathValue<TFormValues, Path<TFormValues>>, {
      shouldDirty: true,
      shouldValidate: false,
    });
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
    <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
      {/* Left column — identity & target */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-name`}
            hint="A human-friendly name shown across dashboards, alerts and reports."
          >
            Name
          </FieldLabel>
          <Input
            id={`${idPrefix}-name`}
            placeholder="My website"
            {...form.register('name' as Path<TFormValues>)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-description`}
            hint="Optional notes about this monitor. Only visible to your team."
          >
            Description
          </FieldLabel>
          <Input
            id={`${idPrefix}-description`}
            placeholder="Optional notes about this monitor"
            {...form.register('description' as Path<TFormValues>)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-type`}
            hint="What we check: HTTP(S) request, TCP port, DNS record, SSL certificate expiry or ICMP ping."
          >
            Type
          </FieldLabel>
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

        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-parent-id`}
            hint="Optional upstream dependency. When the selected monitor is failing, this monitor stays suppressed and does not create a duplicate alert."
          >
            Depends on
          </FieldLabel>
          <Select
            items={Object.fromEntries(
              [{ id: '', name: 'None' }, ...parentOptions].map((monitor) => [
                monitor.id || 'none',
                monitor.name || 'None',
              ])
            )}
            value={parentIdValue || 'none'}
            onValueChange={(value) => {
              form.setValue(
                'parentId' as Path<TFormValues>,
                (value === 'none' ? null : value) as PathValue<TFormValues, Path<TFormValues>>,
                {
                  shouldDirty: true,
                  shouldValidate: true,
                }
              );
            }}
          >
            <SelectTrigger id={`${idPrefix}-parent-id`} className="w-full">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">None</SelectItem>
                {parentOptions.map((monitor) => (
                  <SelectItem key={monitor.id} value={monitor.id}>
                    {monitor.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {isHttp && (
          <>
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-url`}
                hint="The full URL we request, including the scheme (https://)."
              >
                URL
              </FieldLabel>
              <Input
                id={`${idPrefix}-url`}
                placeholder="https://example.com"
                {...form.register('url' as Path<TFormValues>)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-expected-status`}
                hint="The HTTP status code we treat as healthy. Anything else marks the check as down."
              >
                Expected status
              </FieldLabel>
              <Input
                id={`${idPrefix}-expected-status`}
                type="number"
                placeholder="200"
                {...form.register('expectedStatus' as Path<TFormValues>, { valueAsNumber: true })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-keyword`}
                hint="Optionally require a piece of text to be present (or absent) in the response body."
              >
                Keyword (optional)
              </FieldLabel>
              <Input
                id={`${idPrefix}-config-keyword`}
                placeholder="Text expected in the response"
                value={(configValue.keyword as string) ?? ''}
                onChange={(e) => setConfigField('keyword', e.target.value)}
              />
            </div>
            {typeof configValue.keyword === 'string' && configValue.keyword.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <FieldLabel
                  htmlFor={`${idPrefix}-config-keyword-mode`}
                  hint="Whether the keyword must be present (contains) or absent (not contains) in the response."
                >
                  Keyword mode
                </FieldLabel>
                <Select
                  items={Object.fromEntries(
                    keywordModeOptions.map((opt) => [opt.value, opt.label])
                  )}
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
          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-config-host`}
              hint="The hostname or IP address to reach, without a scheme (e.g. example.com)."
            >
              Host
            </FieldLabel>
            <Input
              id={`${idPrefix}-config-host`}
              placeholder="example.com"
              value={(configValue.host as string) ?? ''}
              onChange={(e) => setConfigField('host', e.target.value)}
            />
          </div>
        )}

        {isTcp && (
          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-config-port`}
              hint="The TCP port to connect to (e.g. 443 for HTTPS, 5432 for Postgres)."
            >
              Port
            </FieldLabel>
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
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-hostname`}
                hint="The domain name to resolve DNS records for (e.g. example.com)."
              >
                Hostname
              </FieldLabel>
              <Input
                id={`${idPrefix}-config-hostname`}
                placeholder="example.com"
                value={(configValue.hostname as string) ?? ''}
                onChange={(e) => setConfigField('hostname', e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-record-type`}
                hint="Which DNS record to resolve and validate (A, AAAA, CNAME, MX, TXT, NS)."
              >
                Record type
              </FieldLabel>
              <Select
                items={Object.fromEntries(dnsRecordTypeOptions.map((rt) => [rt, rt]))}
                value={(configValue.recordType as string) ?? undefined}
                onValueChange={(value) =>
                  value && setConfigField('recordType', value as DnsRecordType)
                }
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
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-expected-value`}
                hint="Optionally require the record to resolve to this exact value."
              >
                Expected value (optional)
              </FieldLabel>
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
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-host`}
                hint="The hostname whose TLS certificate we inspect (e.g. example.com)."
              >
                Host
              </FieldLabel>
              <Input
                id={`${idPrefix}-config-host`}
                placeholder="example.com"
                value={(configValue.host as string) ?? ''}
                onChange={(e) => setConfigField('host', e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-port`}
                hint="The TLS port to connect to. Usually 443 for HTTPS."
              >
                Port
              </FieldLabel>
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
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor={`${idPrefix}-config-warn-days`}
                hint="Start warning this many days before the certificate expires."
              >
                Warn days before expiry
              </FieldLabel>
              <Input
                id={`${idPrefix}-config-warn-days`}
                type="number"
                placeholder="30"
                value={(configValue.warnDays as number) ?? 30}
                onChange={(e) =>
                  setConfigField(
                    'warnDays',
                    e.target.value === '' ? undefined : Number(e.target.value)
                  )
                }
              />
            </div>
          </>
        )}
      </div>

      {/* Right column — preview & operational settings */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <FieldLabel hint="A live preview of the target you are monitoring.">Preview</FieldLabel>
          <SitePreview target={previewTarget} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-region`}
              hint="The region checks are run from. Pick the one closest to your users."
            >
              Region
            </FieldLabel>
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

          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-status`}
              hint="Active runs checks, Paused keeps history but stops checking, Disabled turns it off."
            >
              Status
            </FieldLabel>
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

          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-interval`}
              hint="How often we run the check, in seconds."
            >
              Interval (s)
            </FieldLabel>
            <Input
              id={`${idPrefix}-interval`}
              type="number"
              placeholder="60"
              {...form.register('intervalSeconds' as Path<TFormValues>, { valueAsNumber: true })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-timeout`}
              hint="How long we wait for a response before marking the check as failed, in milliseconds."
            >
              Timeout (ms)
            </FieldLabel>
            <Input
              id={`${idPrefix}-timeout`}
              type="number"
              placeholder="10000"
              {...form.register('timeoutMs' as Path<TFormValues>, { valueAsNumber: true })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-failure-threshold`}
              hint="How many consecutive failed checks confirm an incident."
            >
              Failure confirmations
            </FieldLabel>
            <Input
              id={`${idPrefix}-failure-threshold`}
              type="number"
              min={2}
              max={5}
              placeholder="3"
              {...form.register('failureThreshold' as Path<TFormValues>, { valueAsNumber: true })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor={`${idPrefix}-recovery-threshold`}
              hint="How many consecutive healthy checks confirm recovery."
            >
              Recovery confirmations
            </FieldLabel>
            <Input
              id={`${idPrefix}-recovery-threshold`}
              type="number"
              min={2}
              max={5}
              placeholder="3"
              {...form.register('recoveryThreshold' as Path<TFormValues>, { valueAsNumber: true })}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-slo-target`}
            hint="Your target uptime percentage. Used to compute the SLO / error budget."
          >
            SLO target %
          </FieldLabel>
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

        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-environment`}
            hint="Blast radius. Routing rules use this to decide how loudly an incident is allowed to be."
          >
            Environment
          </FieldLabel>
          <Select
            items={monitorEnvironmentLabel}
            value={environment ?? 'production'}
            onValueChange={(value) =>
              value && setFieldValue('environment', value as MonitorEnvironment)
            }
          >
            <SelectTrigger id={`${idPrefix}-environment`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {monitorEnvironmentOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {monitorEnvironmentLabel[option]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <FieldLabel
            htmlFor={`${idPrefix}-tags`}
            hint="Labels that routing rules can match on, e.g. billing, payments."
          >
            Tags
          </FieldLabel>
          <TagPicker
            id={`${idPrefix}-tags`}
            value={tags}
            onChange={(next) => setFieldValue('tags', next)}
          />
        </div>

        {/* Slow is the new down: a broken budget opens an incident like an outage. */}
        <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3">
          <Label className="flex items-center justify-between gap-3 text-sm">
            <FieldLabel hint="When the ceiling is broken this many checks in a row, an incident opens and notifies exactly as a hard failure would.">
              Latency budget
            </FieldLabel>
            <Checkbox
              checked={Boolean(latencyBudget?.enabled)}
              onCheckedChange={(checked) =>
                setFieldValue(
                  'latencyBudget',
                  checked
                    ? {
                        enabled: true,
                        percentile: latencyBudget?.percentile ?? 95,
                        thresholdMs: latencyBudget?.thresholdMs ?? 1000,
                        forConsecutiveChecks: latencyBudget?.forConsecutiveChecks ?? 3,
                      }
                    : null
                )
              }
            />
          </Label>

          {latencyBudget?.enabled ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-neutral-500">Percentile</span>
                <Select
                  items={Object.fromEntries(
                    latencyBudgetPercentileOptions.map((option) => [String(option), `p${option}`])
                  )}
                  value={String(latencyBudget.percentile)}
                  onValueChange={(value) =>
                    value &&
                    setFieldValue('latencyBudget', {
                      ...latencyBudget,
                      percentile: Number(value) as LatencyBudget['percentile'],
                    })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {latencyBudgetPercentileOptions.map((option) => (
                        <SelectItem key={option} value={String(option)}>
                          p{option}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-neutral-500">Ceiling (ms)</span>
                <Input
                  type="number"
                  min={1}
                  max={120000}
                  value={latencyBudget.thresholdMs}
                  onChange={(event) =>
                    setFieldValue('latencyBudget', {
                      ...latencyBudget,
                      thresholdMs: Number(event.target.value),
                    })
                  }
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-neutral-500">Checks in a row</span>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={latencyBudget.forConsecutiveChecks}
                  onChange={(event) =>
                    setFieldValue('latencyBudget', {
                      ...latencyBudget,
                      forConsecutiveChecks: Number(event.target.value),
                    })
                  }
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export { MonitorFormFields };
