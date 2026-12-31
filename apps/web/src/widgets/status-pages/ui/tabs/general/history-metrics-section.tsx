'use client';

import { useStatusPageCapabilities, useStatusPageGeneral } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Input } from '@statter/ui/components/input';
import { Switch } from '@statter/ui/components/switch';

interface HistoryMetricsSectionProps {
  form: ReturnType<typeof useStatusPageGeneral>['form'];
  capabilities: ReturnType<typeof useStatusPageCapabilities>['capabilities'];
}

const HistoryMetricsSection = ({ form, capabilities }: HistoryMetricsSectionProps) => {
  const { errors } = form.formState;
  return (
    <SettingsSection
      title="History and metrics"
      description="What the page shows below each component."
    >
      <SettingsRow
        label="Days of history shown"
        htmlFor="general-history"
        description={`Your plan allows up to ${capabilities?.maxHistoryDays ?? 90} days.`}
        error={errors.historyDays?.message}
      >
        <Input
          id="general-history"
          type="number"
          min={1}
          max={capabilities?.maxHistoryDays ?? 90}
          {...form.register('historyDays', { valueAsNumber: true })}
        />
      </SettingsRow>

      <SettingsRow
        label="Timezone"
        htmlFor="general-timezone"
        description="IANA name, for example Europe/Kyiv. Dates on the page are rendered in it."
      >
        <Input id="general-timezone" placeholder="UTC" {...form.register('timezone')} />
      </SettingsRow>

      <SettingsRow label="Show uptime percentages" align="end" asLabel>
        <Switch
          checked={form.watch('showUptimePct')}
          onCheckedChange={(checked) => form.setValue('showUptimePct', checked)}
        />
      </SettingsRow>

      <SettingsRow label="Show response time chart" align="end" asLabel>
        <Switch
          checked={form.watch('showLatencyChart')}
          onCheckedChange={(checked) => form.setValue('showLatencyChart', checked)}
        />
      </SettingsRow>
    </SettingsSection>
  );
};

export { HistoryMetricsSection };
