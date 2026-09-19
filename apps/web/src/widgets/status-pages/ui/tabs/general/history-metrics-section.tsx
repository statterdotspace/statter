'use client';

import { useStatusPageCapabilities, useStatusPageGeneral } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
import { Switch } from '@statter/ui/components/switch';

interface HistoryMetricsSectionProps {
  form: ReturnType<typeof useStatusPageGeneral>['form'];
  capabilities: ReturnType<typeof useStatusPageCapabilities>['capabilities'];
}

const HistoryMetricsSection = ({ form, capabilities }: HistoryMetricsSectionProps) => {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader>
        <CardTitle>History and metrics</CardTitle>
        <CardDescription>What the page shows below each component.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="general-history">Days of history shown</Label>
          <Input
            id="general-history"
            type="number"
            min={1}
            max={capabilities?.maxHistoryDays ?? 90}
            {...form.register('historyDays', { valueAsNumber: true })}
          />
          <p className="text-muted-foreground text-xs">
            Your plan allows up to {capabilities?.maxHistoryDays ?? 90} days.
          </p>
          {errors.historyDays ? (
            <p className="text-destructive text-xs">{errors.historyDays.message}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="general-timezone">Timezone</Label>
          <Input id="general-timezone" placeholder="UTC" {...form.register('timezone')} />
          <p className="text-muted-foreground text-xs">
            IANA name, for example Europe/Kyiv. Dates on the page are rendered in it.
          </p>
        </div>

        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Show uptime percentages</span>
          <Switch
            checked={form.watch('showUptimePct')}
            onCheckedChange={(checked) => form.setValue('showUptimePct', checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Show response time chart</span>
          <Switch
            checked={form.watch('showLatencyChart')}
            onCheckedChange={(checked) => form.setValue('showLatencyChart', checked)}
          />
        </label>
      </CardContent>
    </Card>
  );
};

export { HistoryMetricsSection };
