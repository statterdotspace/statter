'use client';

import type { FormEventHandler } from 'react';
import { Sparkles } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@statter/ui/components/button';
import { DialogFooter } from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { Textarea } from '@statter/ui/components/textarea';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Field, FieldError } from '@statter/ui/components';
import { Combobox } from '@statter/ui/components/combobox-select';
import { MultiSelect } from '@statter/ui/components/multi-select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import {
  DEFAULT_DATABASE_PORTS,
  DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
  DEFAULT_PING_PACKETS,
} from '@statter/utils';
import {
  MonitorTypeIcon,
  defaultMonitorRegion,
  monitorEnvironmentLabel,
  monitorEnvironmentOptions,
  monitorRegionLabelWithFlag,
  monitorTypeDescription,
  monitorTypeLabel,
  monitorTypeOptions,
} from '@/entities/monitor';
import type { MonitorConfig, MonitorEnvironment, MonitorRegion, MonitorType } from '@/entities';
import { TagPicker } from '@/features/tag';
import type { MonitorFormValues } from '../model/types';
import { useMonitorFieldHelpers } from '../model/use-monitor-field-helpers';
import { useMonitorFormPanels } from '../model/use-monitor-form-panels';
import { useMonitorRegionCapabilities } from '../model/use-monitor-region-capabilities';
import {
  monitorCheckPanelDescription,
  monitorCheckPanelTitle,
  monitorPanelDescription,
  monitorPanelTitle,
} from '../model/monitor-form-panels';
import { MonitorPreviewCard } from './monitor-preview-card';
import { MonitorSettingsBar } from './monitor-settings-bar';
import { MonitorSettingsDialog } from './monitor-settings-dialog';
import { MonitorTargetFields } from './monitor-target-fields';
import { MonitorCheckPanel } from './panels/monitor-check-panel';
import { MonitorDependencyPanel } from './panels/monitor-dependency-panel';
import { MonitorLatencyPanel } from './panels/monitor-latency-panel';
import { MonitorReliabilityPanel } from './panels/monitor-reliability-panel';

interface MonitorFormProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
  formId: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  isSubmitDisabled?: boolean;
  excludeMonitorId?: string;
}

const configForType = (type: MonitorType): MonitorConfig => {
  switch (type) {
    case 'ssl':
      return { port: 443, warnDays: 30 } as MonitorConfig;
    case 'heartbeat':
      return { expectedPeriodSeconds: 3600, gracePeriodSeconds: 60 } as MonitorConfig;
    case 'ping':
      return {
        packets: DEFAULT_PING_PACKETS,
        packetLossThresholdPct: DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
      } as MonitorConfig;
    case 'postgres':
    case 'mysql':
    case 'mongodb':
    case 'redis':
      return { port: DEFAULT_DATABASE_PORTS[type] } as MonitorConfig;
    default:
      return {} as MonitorConfig;
  }
};

const deriveName = (
  type: MonitorType,
  url: string | undefined,
  config: Record<string, unknown>
): string => {
  if (type === 'http' || type === 'https') {
    if (!url) return '';
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  }
  if (type === 'dns') return (config.hostname as string) ?? '';
  if (type === 'heartbeat') return '';
  return (config.host as string) ?? '';
};

const MonitorForm = ({
  form,
  idPrefix,
  formId,
  onSubmit,
  onCancel,
  submitLabel,
  submittingLabel,
  isSubmitting,
  isSubmitDisabled = false,
  excludeMonitorId,
}: MonitorFormProps) => {
  const { config, getError, setField } = useMonitorFieldHelpers(form);
  const panels = useMonitorFormPanels(form);
  const regionCapabilities = useMonitorRegionCapabilities();

  const type = form.watch('type');
  const name = form.watch('name');
  const url = form.watch('url');
  const regions = form.watch('regions') ?? [];
  const environment = form.watch('environment');
  const tags = form.watch('tags') ?? [];

  const isHeartbeat = type === 'heartbeat';
  const regionMax = Math.max(1, regionCapabilities.maxRegions);
  const requiredConfirmations = regionCapabilities.confirmationsFor(regions.length);
  const regionHint = regionCapabilities.isLocked
    ? 'Checking one monitor from several regions is available from the Business plan.'
    : regions.length <= 1
      ? 'One region: an incident opens as soon as this region reaches the failure threshold.'
      : `An incident opens once ${requiredConfirmations} of ${regions.length} regions confirm the failure. Change the policy in Settings → Alerting.`;

  const suggestedName = deriveName(type, url, config);
  const canSuggestName = suggestedName.length > 0 && suggestedName !== name;

  const handleTypeChange = (nextType: MonitorType) => {
    setField('type', nextType);
    setField('config', configForType(nextType));
    if (nextType !== 'http' && nextType !== 'https') {
      setField('url', '');
      setField('expectedStatus', undefined);
    }
    if (nextType === 'heartbeat' && regions.length === 0) {
      setField('regions', [defaultMonitorRegion]);
    }
  };

  const openPanel = panels.openPanel;

  return (
    <>
      <form
        id={formId}
        onSubmit={onSubmit}
        className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_25rem]"
      >
        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-type`}
              hint="What we check: HTTP(S) request, TCP port, DNS record, SSL certificate expiry, ICMP ping, a database connection, or a heartbeat your job pings."
            >
              Monitor type
            </FieldLabel>
            <Combobox
              id={`${idPrefix}-type`}
              hideSearch
              icon={<MonitorTypeIcon type={type} />}
              options={monitorTypeOptions.map((option) => ({
                value: option,
                label: monitorTypeLabel[option],
                icon: <MonitorTypeIcon type={option} />,
                keywords: monitorTypeDescription[option],
              }))}
              value={type}
              onValueChange={(value) => handleTypeChange(value as MonitorType)}
            />
            <p className="text-xs text-muted-foreground">{monitorTypeDescription[type]}</p>
          </Field>

          <MonitorTargetFields form={form} idPrefix={idPrefix} />

          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel
                htmlFor={`${idPrefix}-name`}
                hint="A human-friendly name shown across dashboards, alerts and reports."
              >
                Name
              </FieldLabel>
              {canSuggestName ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={() => setField('name', suggestedName)}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground"
                      />
                    }
                  >
                    <Sparkles className="size-3.5" aria-hidden />
                    Use target
                  </TooltipTrigger>
                  <TooltipContent side="top">Name it “{suggestedName}”</TooltipContent>
                </Tooltip>
              ) : null}
            </div>
            <Input
              id={`${idPrefix}-name`}
              placeholder="My website"
              aria-invalid={Boolean(getError('name'))}
              {...form.register('name')}
            />
            <FieldError>{getError('name')}</FieldError>
          </Field>

          {/* Interval and regions are polling concepts — a heartbeat is pushed. */}
          {!isHeartbeat && (
            <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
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
                  htmlFor={`${idPrefix}-regions`}
                  hint="The regions checks run from, in parallel. With more than one, an incident only opens once enough of them agree the monitor is down."
                >
                  Regions
                </FieldLabel>
                <MultiSelect
                  id={`${idPrefix}-regions`}
                  options={regionCapabilities.availableRegions.map((region) => ({
                    value: region,
                    label: monitorRegionLabelWithFlag(region),
                  }))}
                  value={regions}
                  disabled={regionCapabilities.isLocked && regions.length <= 1}
                  placeholder="Select regions..."
                  onValueChange={(value) =>
                    setField('regions', value.slice(0, regionMax) as MonitorRegion[])
                  }
                />
                <FieldError>{getError('regions')}</FieldError>
              </Field>

              <p className="col-span-2 -mt-1 text-xs text-muted-foreground">{regionHint}</p>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <MonitorPreviewCard form={form} />

          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-environment`}
              hint="Blast radius. Routing rules use this to decide how loudly an incident is allowed to be."
            >
              Environment
            </FieldLabel>
            <Combobox
              id={`${idPrefix}-environment`}
              hideSearch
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

          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-description`}
              hint="Optional notes about this monitor. Only visible to your team."
            >
              Description
            </FieldLabel>
            <Textarea
              id={`${idPrefix}-description`}
              rows={2}
              placeholder="Optional notes"
              className="min-h-0 text-sm"
              {...form.register('description')}
            />
          </Field>
        </aside>
      </form>

      <DialogFooter className="flex-row flex-wrap items-center justify-between gap-3 sm:justify-between">
        <MonitorSettingsBar panels={panels.panels} onOpen={panels.open} />

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting || isSubmitDisabled}>
            {isSubmitting ? submittingLabel : submitLabel}
          </Button>
        </div>
      </DialogFooter>

      <MonitorSettingsDialog
        open={openPanel === 'check'}
        title={monitorCheckPanelTitle[type] ?? 'Response'}
        description={monitorCheckPanelDescription[type]}
        onCancel={panels.cancel}
        onConfirm={panels.confirm}
      >
        <MonitorCheckPanel form={form} idPrefix={idPrefix} />
      </MonitorSettingsDialog>

      <MonitorSettingsDialog
        open={openPanel === 'reliability'}
        title={monitorPanelTitle.reliability}
        description={monitorPanelDescription.reliability}
        onCancel={panels.cancel}
        onConfirm={panels.confirm}
      >
        <MonitorReliabilityPanel form={form} idPrefix={idPrefix} />
      </MonitorSettingsDialog>

      <MonitorSettingsDialog
        open={openPanel === 'latency'}
        title={monitorPanelTitle.latency}
        description={monitorPanelDescription.latency}
        onCancel={panels.cancel}
        onConfirm={panels.confirm}
      >
        <MonitorLatencyPanel form={form} idPrefix={idPrefix} />
      </MonitorSettingsDialog>

      <MonitorSettingsDialog
        open={openPanel === 'dependency'}
        title={monitorPanelTitle.dependency}
        description={monitorPanelDescription.dependency}
        onCancel={panels.cancel}
        onConfirm={panels.confirm}
      >
        <MonitorDependencyPanel
          form={form}
          idPrefix={idPrefix}
          excludeMonitorId={excludeMonitorId}
        />
      </MonitorSettingsDialog>
    </>
  );
};

export { MonitorForm };
