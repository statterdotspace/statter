'use client';

import { FlaskConical } from 'lucide-react';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  incidentTriggerLabel,
  incidentTriggerOptions,
  type IncidentSeverity,
  type IncidentTrigger,
} from '@/entities/incident';
import {
  monitorEnvironmentLabel,
  monitorEnvironmentOptions,
  type MonitorEnvironment,
} from '@/entities/monitor';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { cn } from '@/shared/lib/utils';
import { Label } from '@statter/ui/components/label';
import { MultiSelect } from '@statter/ui/components/multi-select';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { ToggleGroup, ToggleGroupItem } from '@statter/ui/components/toggle-group';
import { useIncidentSimulator } from '../model/use-incident-simulator';

interface IncidentSimulatorProps {
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
  confirmation: string;
}

/**
 * The visible result of the whole page: pick what kind of incident, read what
 * the current configuration does with it, minute by minute.
 */
const IncidentSimulator = (props: IncidentSimulatorProps) => {
  const { sample, patch, tagOptions, result } = useIncidentSimulator(props);

  return (
    <section
      aria-labelledby="incident-simulator-title"
      className="grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[18rem_minmax(0,1fr)]"
    >
      <div className="flex flex-col gap-4 border-b border-border bg-muted/30 p-5 lg:border-r lg:border-b-0">
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground ring-1 ring-border">
            <FlaskConical className="size-4" aria-hidden />
          </span>
          <div>
            <h2 id="incident-simulator-title" className="text-sm font-semibold text-foreground">
              What happens when a monitor fails?
            </h2>
            <p className="text-xs text-muted-foreground">
              Describe a sample incident and see who gets alerted, and when. Nothing is sent.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs">Severity</Label>
          <ToggleGroup
            value={[sample.severity]}
            onValueChange={(value) => {
              const next = value[0] as IncidentSeverity | undefined;
              if (next) patch({ severity: next });
            }}
            variant="outline"
            size="sm"
            className="w-full"
          >
            {incidentSeverityOptions.map((severity) => (
              <ToggleGroupItem key={severity} value={severity} className="flex-1">
                {incidentSeverityLabel[severity]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="simulator-environment" className="text-xs">
              Environment
            </Label>
            <Select
              items={monitorEnvironmentLabel}
              value={sample.environment}
              onValueChange={(value) =>
                value && patch({ environment: value as MonitorEnvironment })
              }
            >
              <SelectTrigger id="simulator-environment" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {monitorEnvironmentOptions.map((environment) => (
                    <SelectItem key={environment} value={environment}>
                      {monitorEnvironmentLabel[environment]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="simulator-cause" className="text-xs">
              Cause
            </Label>
            <Select
              items={incidentTriggerLabel}
              value={sample.trigger}
              onValueChange={(value) => value && patch({ trigger: value as IncidentTrigger })}
            >
              <SelectTrigger id="simulator-cause" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {incidentTriggerOptions.map((trigger) => (
                    <SelectItem key={trigger} value={trigger}>
                      {incidentTriggerLabel[trigger]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        {tagOptions.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="simulator-tags" className="text-xs">
              Monitor tags
            </Label>
            <MultiSelect
              id="simulator-tags"
              options={tagOptions.map((tag) => ({ value: tag, label: `#${tag}` }))}
              value={sample.tags}
              onValueChange={(next) => patch({ tags: next })}
              placeholder="No tags"
            />
          </div>
        ) : null}
      </div>

      <ol className="flex flex-col p-5" aria-live="polite">
        {result.steps.map((step, index) => (
          <li key={index} className="grid grid-cols-[6.5rem_1rem_minmax(0,1fr)] gap-x-3">
            <span className="pt-0.5 text-right text-xs text-muted-foreground tabular-nums">
              {step.when}
            </span>
            <span className="relative flex justify-center" aria-hidden>
              <span
                className={cn(
                  'relative z-10 mt-1.5 size-2.5 rounded-full ring-4 ring-card',
                  step.tone === 'warning' && 'bg-amber-500',
                  step.tone === 'default' && 'bg-primary',
                  step.tone === 'muted' && 'bg-muted-foreground/40'
                )}
              />
              {index < result.steps.length - 1 ? (
                <span className="absolute top-3 bottom-0 w-px bg-border" />
              ) : null}
            </span>
            <div className="min-w-0 pb-4">
              <p
                className={cn(
                  'text-sm',
                  step.tone === 'muted' ? 'text-muted-foreground' : 'text-foreground',
                  step.tone === 'warning' && 'text-amber-700 dark:text-amber-400'
                )}
              >
                {step.title}
              </p>
              {step.detail ? <p className="text-xs text-muted-foreground">{step.detail}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export { IncidentSimulator };
