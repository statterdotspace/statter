'use client';

import { useEffect, useState } from 'react';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  type IncidentSeverity,
} from '@/entities/incident';
import type {
  CreateNotificationPayload,
  NotificationChannelDef,
  QuietHours,
} from '@/entities/notification';
import { useTimezone } from '@/shared/lib/date';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { SelectGroup } from '@statter/ui/components';

interface ConnectChannelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null while no channel is being configured. */
  channelDef: NotificationChannelDef | null;
  onConnect: (payload: CreateNotificationPayload) => Promise<unknown>;
  isLoading: boolean;
}

const defaultQuietHours = (timezone: string): QuietHours => ({
  enabled: false,
  start: '22:00',
  end: '08:00',
  // Quiet hours are kept on the user's own clock.
  timezone,
  // SEV-1 always rings through; anything quieter waits for morning.
  minSeverity: 'sev1',
});

const ConnectChannelDialog = ({
  open,
  onOpenChange,
  channelDef,
  onConnect,
  isLoading,
}: ConnectChannelDialogProps) => {
  const timezone = useTimezone();
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [quietHours, setQuietHours] = useState<QuietHours>(() => defaultQuietHours(timezone));

  useEffect(() => {
    if (!open) return;
    setName('');
    setValues({});
    setQuietHours(defaultQuietHours(timezone));
  }, [open, channelDef, timezone]);

  if (!channelDef) return null;

  const handleSubmit = async () => {
    await onConnect({
      channel: channelDef.channel,
      name: name.trim() || undefined,
      config: Object.fromEntries(
        Object.entries(values).filter(([, value]) => value.trim().length > 0)
      ),
      quietHours: quietHours.enabled ? quietHours : undefined,
    });
    onOpenChange(false);
  };

  const requiredFilled = channelDef.fields
    .filter((field) => !field.optional)
    .every((field) => (values[field.key] ?? '').trim().length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect {channelDef.label}</DialogTitle>
          <DialogDescription>{channelDef.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <div className="space-y-1.5">
            <FieldLabel
              htmlFor="channel-name"
              hint="A friendly name for this destination, shown when picking channels in routing rules."
            >
              Label
            </FieldLabel>
            <Input
              id="channel-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={`${channelDef.label} — on-call`}
            />
            <p className="text-xs text-neutral-500">
              Shown when picking destinations in routing rules.
            </p>
          </div>

          {channelDef.fields.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <Label htmlFor={`channel-${field.key}`}>
                {field.label}
                {field.optional ? (
                  <span className="ml-1 text-xs font-normal text-neutral-400">(optional)</span>
                ) : null}
              </Label>
              <Input
                id={`channel-${field.key}`}
                type={field.secret ? 'password' : 'text'}
                value={values[field.key] ?? ''}
                onChange={(event) =>
                  setValues((current) => ({ ...current, [field.key]: event.target.value }))
                }
                placeholder={field.placeholder}
              />
            </div>
          ))}

          <div className="space-y-3 rounded-lg border border-neutral-200 p-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>
                <span className="block font-medium">Quiet hours</span>
                <span className="block text-xs text-neutral-500">
                  Hold back the quiet incidents overnight.
                </span>
              </span>
              <Switch
                checked={quietHours.enabled}
                onCheckedChange={(checked) =>
                  setQuietHours((current) => ({ ...current, enabled: checked }))
                }
              />
            </label>

            {quietHours.enabled ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-xs text-neutral-500">From</span>
                    <Input
                      type="time"
                      value={quietHours.start}
                      onChange={(event) =>
                        setQuietHours((current) => ({ ...current, start: event.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-neutral-500">To</span>
                    <Input
                      type="time"
                      value={quietHours.end}
                      onChange={(event) =>
                        setQuietHours((current) => ({ ...current, end: event.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-neutral-500">Always ring through at</span>
                  <Select
                    items={Object.fromEntries(
                      incidentSeverityOptions.map((severity) => [
                        severity,
                        `${incidentSeverityLabel[severity]} and above`,
                      ])
                    )}
                    value={quietHours.minSeverity}
                    onValueChange={(value) =>
                      value &&
                      setQuietHours((current) => ({
                        ...current,
                        minSeverity: value as IncidentSeverity,
                      }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {incidentSeverityOptions.map((severity) => (
                          <SelectItem key={severity} value={severity}>
                            {incidentSeverityLabel[severity]} and above
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-neutral-500">Timezone</span>
                  <Input
                    value={quietHours.timezone}
                    onChange={(event) =>
                      setQuietHours((current) => ({ ...current, timezone: event.target.value }))
                    }
                    placeholder="Europe/Kyiv"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!requiredFilled || isLoading}>
            {isLoading ? 'Connecting…' : 'Connect'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConnectChannelDialog };
