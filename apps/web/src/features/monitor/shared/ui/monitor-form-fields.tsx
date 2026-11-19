import type { ReactNode } from 'react';
import type { FieldPath, FieldPathValue, UseFormReturn } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import {
  DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
  DEFAULT_PING_PACKETS,
  isString,
} from '@statter/utils';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@statter/ui/components/accordion';
import { monitorApi } from '@/shared/api';
import { MultiSelect } from '@statter/ui/components/multi-select';
import { useMonitorRegionCapabilities } from '../model/use-monitor-region-capabilities';
import {
  dnsRecordTypeOptions,
  keywordModeOptions,
  latencyBudgetPercentileOptions,
  monitorEnvironmentLabel,
  monitorEnvironmentOptions,
  monitorStatusOptions,
  monitorTypeOptions,
} from '@/entities/monitor';
import type { MonitorFormValues } from '../model/types';
import type {
  DnsRecordType,
  KeywordMode,
  LatencyBudget,
  MonitorConfig,
  MonitorEnvironment,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '@/entities';
import { Combobox } from '@statter/ui/components/combobox-select';
import { Checkbox, Field, FieldError, Label } from '@statter/ui/components';
import { TagPicker } from '@/features/tag';

type FieldName = FieldPath<MonitorFormValues>;

const isHttpType = (type: MonitorType) => type === 'http' || type === 'https';

interface MonitorFormFieldsProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
  excludeMonitorId?: string;
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
    {children}
  </section>
);

const MonitorFormFields = ({ form, idPrefix, excludeMonitorId }: MonitorFormFieldsProps) => {
  const latencyBudget = form.watch('latencyBudget');
  const environment = form.watch('environment');
  const parentId = form.watch('parentId');
  const tags = form.watch('tags') ?? [];
  const typeValue = form.watch('type');
  const regionValues = form.watch('regions') ?? [];
  const statusValue = form.watch('status');

  const config = (form.watch('config') ?? {}) as Record<string, unknown>;

  const regionCapabilities = useMonitorRegionCapabilities();
  const regionMax = Math.max(1, regionCapabilities.maxRegions);
  const requiredConfirmations = regionCapabilities.confirmationsFor(regionValues.length);
  const regionHint = regionCapabilities.isLocked
    ? 'Checking one monitor from several regions is available from the Business plan.'
    : regionValues.length <= 1
      ? 'One region: an incident opens as soon as this region reaches the failure threshold.'
      : `An incident opens once ${requiredConfirmations} of ${regionValues.length} regions confirm the failure. Change the policy in Settings → Alerting.`;

  const getError = (name: FieldName): string | undefined => {
    const message = form.getFieldState(name, form.formState).error?.message;
    return isString(message) ? message : undefined;
  };

  const setField = <TName extends FieldName>(
    name: TName,
    value: FieldPathValue<MonitorFormValues, TName>
  ) => form.setValue(name, value, { shouldDirty: true, shouldValidate: true });

  const setConfigField = (key: string, value: unknown) =>
    setField('config', { ...config, [key]: value } as MonitorConfig);

  const { data: monitorOptions } = useQuery({
    queryKey: ['monitors', 'parent-options'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100, sortBy: 'name', sortOrder: 'ASC' }),
    staleTime: 5 * 60 * 1000,
  });

  const parentOptions = (monitorOptions?.data ?? []).filter(
    (monitor) => monitor.id !== excludeMonitorId
  );

  const { isHttp, isTcp, isDns, isSsl, isPing, isHeartbeat } = {
    isHttp: ['http', 'https'].includes(typeValue),
    isTcp: typeValue === 'tcp',
    isDns: typeValue === 'dns',
    isSsl: typeValue === 'ssl',
    isPing: typeValue === 'ping',
    isHeartbeat: typeValue === 'heartbeat',
  };

  const scheduleMode: 'period' | 'cron' =
    typeof config.cronExpression === 'string' && config.cronExpression.length > 0
      ? 'cron'
      : 'period';

  // Open "Advanced" by default when it already carries non-default settings.
  const advancedDefaultOpen =
    Boolean(latencyBudget?.enabled) ||
    form.getValues('sloTargetPct') !== 99.9 ||
    form.getValues('failureThreshold') !== 3 ||
    form.getValues('recoveryThreshold') !== 3;

  const handleTypeChange = (nextType: MonitorType) => {
    setField('type', nextType);
    // reset per-type fields so зайві не летять на бек
    const nextConfig: MonitorConfig =
      nextType === 'ssl'
        ? ({ port: 443, warnDays: 30 } as MonitorConfig)
        : nextType === 'heartbeat'
          ? ({ expectedPeriodSeconds: 3600, gracePeriodSeconds: 60 } as MonitorConfig)
          : nextType === 'ping'
            ? ({
                packets: DEFAULT_PING_PACKETS,
                packetLossThresholdPct: DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
              } as MonitorConfig)
            : ({} as MonitorConfig);
    setField('config', nextConfig);
    if (!isHttpType(nextType)) {
      setField('url', '');
      setField('expectedStatus', undefined);
    }
  };

  const setScheduleMode = (mode: 'period' | 'cron') => {
    // Period and cron are mutually exclusive — switching drops the other field.
    const next: Record<string, unknown> = {
      gracePeriodSeconds: (config.gracePeriodSeconds as number) ?? 60,
      pingToken: config.pingToken,
    };
    if (mode === 'cron') next.cronExpression = (config.cronExpression as string) ?? '0 * * * *';
    else next.expectedPeriodSeconds = (config.expectedPeriodSeconds as number) ?? 3600;
    setField('config', next as MonitorConfig);
  };

  return (
    <div className="grid gap-x-6 gap-y-6 md:grid-cols-2">
      {/* Left column — identity & target */}
      <div className="flex flex-col gap-6">
        <Section title="General">
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-name`}
              hint="A human-friendly name shown across dashboards, alerts and reports."
            >
              Name
            </FieldLabel>
            <Input
              id={`${idPrefix}-name`}
              placeholder="My website"
              aria-invalid={Boolean(getError('name'))}
              {...form.register('name')}
            />
            <FieldError>{getError('name')}</FieldError>
          </Field>

          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-description`}
              hint="Optional notes about this monitor. Only visible to your team."
            >
              Description
            </FieldLabel>
            <Input
              id={`${idPrefix}-description`}
              placeholder="Optional notes about this monitor"
              {...form.register('description')}
            />
          </Field>

          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-type`}
              hint="What we check: HTTP(S) request, TCP port, DNS record, SSL certificate expiry or ICMP ping."
            >
              Type
            </FieldLabel>
            <Combobox
              id={`${idPrefix}-type`}
              options={monitorTypeOptions.map((type) => ({
                value: type,
                label: type.toUpperCase(),
              }))}
              value={typeValue}
              onValueChange={(value) => handleTypeChange(value as MonitorType)}
            />
          </Field>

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
        </Section>

        <Section title="What we check">
          {isHttp && (
            <>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-url`}
                  hint="The full URL we request, including the scheme (https://)."
                >
                  URL
                </FieldLabel>
                <Input
                  id={`${idPrefix}-url`}
                  placeholder="https://example.com"
                  aria-invalid={Boolean(getError('url'))}
                  {...form.register('url')}
                />
                <FieldError>{getError('url')}</FieldError>
              </Field>
              <Field>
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
                  aria-invalid={Boolean(getError('expectedStatus'))}
                  {...form.register('expectedStatus', { valueAsNumber: true })}
                />
                <FieldError>{getError('expectedStatus')}</FieldError>
              </Field>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-keyword`}
                  hint="Optionally require a piece of text to be present (or absent) in the response body."
                >
                  Keyword (optional)
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-keyword`}
                  placeholder="Text expected in the response"
                  value={(config.keyword as string) ?? ''}
                  onChange={(e) => setConfigField('keyword', e.target.value)}
                />
              </Field>
              {typeof config.keyword === 'string' && config.keyword.length > 0 && (
                <Field>
                  <FieldLabel
                    htmlFor={`${idPrefix}-config-keyword-mode`}
                    hint="Whether the keyword must be present (contains) or absent (not contains) in the response."
                  >
                    Keyword mode
                  </FieldLabel>
                  <Combobox
                    id={`${idPrefix}-config-keyword-mode`}
                    options={keywordModeOptions.map((opt) => ({
                      value: opt.value,
                      label: opt.label,
                    }))}
                    value={(config.keywordMode as string) ?? 'contains'}
                    onValueChange={(value) => setConfigField('keywordMode', value as KeywordMode)}
                  />
                </Field>
              )}
            </>
          )}

          {isHeartbeat && (
            <>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-heartbeat-mode`}
                  hint="How the expected schedule is described: a fixed period, or a cron expression for irregular jobs."
                >
                  Schedule
                </FieldLabel>
                <Combobox
                  id={`${idPrefix}-heartbeat-mode`}
                  options={[
                    { value: 'period', label: 'Every N seconds' },
                    { value: 'cron', label: 'Cron expression' },
                  ]}
                  value={scheduleMode}
                  onValueChange={(value) => setScheduleMode(value as 'period' | 'cron')}
                />
              </Field>

              {scheduleMode === 'period' ? (
                <Field>
                  <FieldLabel
                    htmlFor={`${idPrefix}-config-period`}
                    hint="How often a ping is expected, in seconds. A ping that doesn't arrive within this period (plus grace) opens an incident."
                  >
                    Expected period (s)
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-config-period`}
                    type="number"
                    min={10}
                    max={2592000}
                    placeholder="3600"
                    aria-invalid={Boolean(getError('config.expectedPeriodSeconds'))}
                    value={(config.expectedPeriodSeconds as number) ?? ''}
                    onChange={(e) =>
                      setConfigField(
                        'expectedPeriodSeconds',
                        e.target.value === '' ? undefined : e.target.valueAsNumber
                      )
                    }
                  />
                  <FieldError>{getError('config.expectedPeriodSeconds')}</FieldError>
                </Field>
              ) : (
                <Field>
                  <FieldLabel
                    htmlFor={`${idPrefix}-config-cron`}
                    hint="A 5-field cron expression describing when pings are expected (e.g. 0 2 * * * for daily at 02:00)."
                  >
                    Cron expression
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-config-cron`}
                    placeholder="0 2 * * *"
                    aria-invalid={Boolean(getError('config.expectedPeriodSeconds'))}
                    value={(config.cronExpression as string) ?? ''}
                    onChange={(e) => setConfigField('cronExpression', e.target.value)}
                  />
                  <FieldError>{getError('config.expectedPeriodSeconds')}</FieldError>
                </Field>
              )}

              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-grace`}
                  hint="Slack after the deadline before an incident opens — absorbs a job that runs a little late."
                >
                  Grace period (s)
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-grace`}
                  type="number"
                  min={0}
                  max={604800}
                  placeholder="60"
                  value={(config.gracePeriodSeconds as number) ?? 60}
                  onChange={(e) =>
                    setConfigField(
                      'gracePeriodSeconds',
                      e.target.value === '' ? undefined : e.target.valueAsNumber
                    )
                  }
                />
              </Field>
            </>
          )}

          {(isTcp || isPing) && (
            <Field>
              <FieldLabel
                htmlFor={`${idPrefix}-config-host`}
                hint="The hostname or IP address to reach, without a scheme (e.g. example.com)."
              >
                Host
              </FieldLabel>
              <Input
                id={`${idPrefix}-config-host`}
                placeholder="example.com"
                aria-invalid={Boolean(getError('config.host'))}
                value={(config.host as string) ?? ''}
                onChange={(e) => setConfigField('host', e.target.value)}
              />
              <FieldError>{getError('config.host')}</FieldError>
            </Field>
          )}

          {isPing && (
            <>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-packets`}
                  hint="How many ICMP echo requests each check sends (1-10). More packets make packet loss visible, at the cost of a slightly longer check."
                >
                  Packets
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-packets`}
                  type="number"
                  min={1}
                  max={10}
                  placeholder={String(DEFAULT_PING_PACKETS)}
                  aria-invalid={Boolean(getError('config.packets'))}
                  value={(config.packets as number) ?? DEFAULT_PING_PACKETS}
                  onChange={(e) =>
                    setConfigField(
                      'packets',
                      e.target.value === '' ? undefined : e.target.valueAsNumber
                    )
                  }
                />
                <FieldError>{getError('config.packets')}</FieldError>
              </Field>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-packet-loss`}
                  hint="Packet loss above this percentage marks the check degraded; at or below it the check stays up. Losing every packet is always down. The default tolerates one lost packet out of four, because ICMP is best-effort."
                >
                  Packet loss tolerance (%)
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-packet-loss`}
                  type="number"
                  min={0}
                  max={99}
                  placeholder={String(DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT)}
                  aria-invalid={Boolean(getError('config.packetLossThresholdPct'))}
                  value={
                    (config.packetLossThresholdPct as number) ??
                    DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT
                  }
                  onChange={(e) =>
                    setConfigField(
                      'packetLossThresholdPct',
                      e.target.value === '' ? undefined : e.target.valueAsNumber
                    )
                  }
                />
                <FieldError>{getError('config.packetLossThresholdPct')}</FieldError>
              </Field>
            </>
          )}

          {isTcp && (
            <Field>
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
                aria-invalid={Boolean(getError('config.port'))}
                value={(config.port as number) ?? ''}
                onChange={(e) =>
                  setConfigField('port', e.target.value === '' ? undefined : e.target.valueAsNumber)
                }
              />
              <FieldError>{getError('config.port')}</FieldError>
            </Field>
          )}

          {isDns && (
            <>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-hostname`}
                  hint="The domain name to resolve DNS records for (e.g. example.com)."
                >
                  Hostname
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-hostname`}
                  placeholder="example.com"
                  aria-invalid={Boolean(getError('config.hostname'))}
                  value={(config.hostname as string) ?? ''}
                  onChange={(e) => setConfigField('hostname', e.target.value)}
                />
                <FieldError>{getError('config.hostname')}</FieldError>
              </Field>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-record-type`}
                  hint="Which DNS record to resolve and validate (A, AAAA, CNAME, MX, TXT, NS)."
                >
                  Record type
                </FieldLabel>
                <Combobox
                  id={`${idPrefix}-config-record-type`}
                  placeholder="Select record type"
                  options={dnsRecordTypeOptions.map((rt) => ({ value: rt, label: rt }))}
                  value={(config.recordType as string) ?? ''}
                  onValueChange={(value) => setConfigField('recordType', value as DnsRecordType)}
                />
                <FieldError>{getError('config.recordType')}</FieldError>
              </Field>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-expected-value`}
                  hint="Optionally require the record to resolve to this exact value."
                >
                  Expected value (optional)
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-expected-value`}
                  placeholder="1.2.3.4"
                  value={(config.expectedValue as string) ?? ''}
                  onChange={(e) => setConfigField('expectedValue', e.target.value)}
                />
              </Field>
            </>
          )}

          {isSsl && (
            <>
              <Field>
                <FieldLabel
                  htmlFor={`${idPrefix}-config-host`}
                  hint="The hostname whose TLS certificate we inspect (e.g. example.com)."
                >
                  Host
                </FieldLabel>
                <Input
                  id={`${idPrefix}-config-host`}
                  placeholder="example.com"
                  aria-invalid={Boolean(getError('config.host'))}
                  value={(config.host as string) ?? ''}
                  onChange={(e) => setConfigField('host', e.target.value)}
                />
                <FieldError>{getError('config.host')}</FieldError>
              </Field>
              <Field>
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
                  value={(config.port as number) ?? 443}
                  onChange={(e) =>
                    setConfigField(
                      'port',
                      e.target.value === '' ? undefined : e.target.valueAsNumber
                    )
                  }
                />
              </Field>
              <Field>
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
                  value={(config.warnDays as number) ?? 30}
                  onChange={(e) =>
                    setConfigField(
                      'warnDays',
                      e.target.value === '' ? undefined : e.target.valueAsNumber
                    )
                  }
                />
              </Field>
            </>
          )}
        </Section>
      </div>

      {/* Right column — operational settings */}
      <div className="flex flex-col gap-6">
        <Section title="Schedule">
          <div className="grid grid-cols-2 gap-3">
            <Field className="col-span-2">
              <FieldLabel
                htmlFor={`${idPrefix}-regions`}
                hint="The regions checks run from, in parallel. With more than one, an incident only opens once enough of them agree the monitor is down."
              >
                Regions
              </FieldLabel>
              <MultiSelect
                id={`${idPrefix}-regions`}
                options={regionCapabilities.availableRegions.map((region) => ({
                  value: region,
                  label: region.toUpperCase(),
                }))}
                value={regionValues}
                disabled={regionCapabilities.isLocked && regionValues.length <= 1}
                placeholder="Select regions..."
                onValueChange={(value) =>
                  setField('regions', value.slice(0, regionMax) as MonitorRegion[])
                }
              />
              <p className="text-xs text-muted-foreground">{regionHint}</p>
              <FieldError>{getError('regions')}</FieldError>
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
                options={monitorStatusOptions.map((status) => ({ value: status, label: status }))}
                value={statusValue ?? 'active'}
                onValueChange={(value) => setField('status', value as MonitorStatus)}
              />
            </Field>

            {/* Interval and timeout are polling concepts — a heartbeat is pushed. */}
            {!isHeartbeat && (
              <>
                <Field>
                  <FieldLabel
                    htmlFor={`${idPrefix}-interval`}
                    hint="How often we run the check, in seconds (10–86400)."
                  >
                    Interval (s)
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-interval`}
                    type="number"
                    min={10}
                    max={86400}
                    placeholder="60"
                    aria-invalid={Boolean(getError('intervalSeconds'))}
                    {...form.register('intervalSeconds', { valueAsNumber: true })}
                  />
                  <FieldError>{getError('intervalSeconds')}</FieldError>
                </Field>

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
              </>
            )}
          </div>
        </Section>

        <Section title="Classification">
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-environment`}
              hint="Blast radius. Routing rules use this to decide how loudly an incident is allowed to be."
            >
              Environment
            </FieldLabel>
            <Combobox
              id={`${idPrefix}-environment`}
              options={monitorEnvironmentOptions.map((option) => ({
                value: option,
                label: monitorEnvironmentLabel[option],
              }))}
              value={environment ?? 'production'}
              onValueChange={(value) => setField('environment', value as MonitorEnvironment)}
            />
          </Field>

          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-tags`}
              hint="Labels that routing rules can match on, e.g. billing, payments."
            >
              Tags
            </FieldLabel>
            <TagPicker
              id={`${idPrefix}-tags`}
              value={tags}
              onChange={(next) => setField('tags', next)}
            />
          </Field>
        </Section>

        <Accordion defaultValue={advancedDefaultOpen ? ['advanced'] : undefined}>
          <AccordionItem value="advanced" className="border-none">
            <AccordionTrigger className="text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground hover:no-underline">
              Advanced reliability
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-3">
              {/* A heartbeat opens on one missed deadline and recovers on one ping. */}
              {!isHeartbeat && (
                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel
                      htmlFor={`${idPrefix}-failure-threshold`}
                      hint="How many consecutive failed checks confirm an incident (2–5)."
                    >
                      Failure confirmations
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
                      Recovery confirmations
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

              {/* Slow is the new down: a broken budget opens an incident like an outage. */}
              {!isHeartbeat && (
                <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3">
                  <Label className="flex items-center justify-between gap-3 text-sm">
                    <FieldLabel hint="When the ceiling is broken this many checks in a row, an incident opens and notifies exactly as a hard failure would.">
                      Latency budget
                    </FieldLabel>
                    <Checkbox
                      checked={Boolean(latencyBudget?.enabled)}
                      onCheckedChange={(checked) =>
                        setField(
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
                        <Combobox
                          options={latencyBudgetPercentileOptions.map((option) => ({
                            value: String(option),
                            label: `p${option}`,
                          }))}
                          value={String(latencyBudget.percentile)}
                          onValueChange={(value) =>
                            setField('latencyBudget', {
                              ...latencyBudget,
                              percentile: Number(value) as LatencyBudget['percentile'],
                            })
                          }
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-neutral-500">Ceiling (ms)</span>
                        <Input
                          type="number"
                          min={1}
                          max={120000}
                          value={latencyBudget.thresholdMs}
                          onChange={(event) =>
                            setField('latencyBudget', {
                              ...latencyBudget,
                              thresholdMs: event.target.valueAsNumber || 0,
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
                            setField('latencyBudget', {
                              ...latencyBudget,
                              forConsecutiveChecks: event.target.valueAsNumber || 0,
                            })
                          }
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
};

export { MonitorFormFields };
