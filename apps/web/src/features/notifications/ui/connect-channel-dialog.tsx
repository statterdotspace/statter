'use client';

import { useEffect, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  type IncidentSeverity,
} from '@/entities/incident';
import type {
  CreateNotificationPayload,
  NotificationChannelDef,
  NotificationConfig,
  QuietHours,
  UpdateNotificationPayload,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { SelectGroup } from '@statter/ui/components';

interface ConnectChannelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null while no channel is being configured. */
  channelDef: NotificationChannelDef | null;
  /** When set, the dialog edits this destination instead of creating one. */
  notification?: NotificationConfig | null;
  onConnect: (payload: CreateNotificationPayload) => Promise<unknown>;
  onUpdate?: (id: string, payload: UpdateNotificationPayload) => Promise<unknown>;
  onDelete?: (id: string) => Promise<unknown>;
  /** Sends a clearly-labelled sample through this destination. */
  onTest?: (id: string) => Promise<unknown>;
  isLoading: boolean;
  isDeleting?: boolean;
  isTesting?: boolean;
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

/** Pulls the string-valued config fields back out for an edit form prefill. */
const configToValues = (
  channelDef: NotificationChannelDef,
  config: Record<string, unknown>
): Record<string, string> =>
  Object.fromEntries(
    channelDef.fields.map((field) => {
      const value = config[field.key];
      return [field.key, typeof value === 'string' ? value : ''];
    })
  );

const ConnectChannelDialog = ({
  open,
  onOpenChange,
  channelDef,
  notification,
  onConnect,
  onUpdate,
  onDelete,
  onTest,
  isLoading,
  isDeleting = false,
  isTesting = false,
}: ConnectChannelDialogProps) => {
  const timezone = useTimezone();
  const isEdit = Boolean(notification);
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(true);
  const [quietHours, setQuietHours] = useState<QuietHours>(() => defaultQuietHours(timezone));

  useEffect(() => {
    if (!open || !channelDef) return;
    if (notification) {
      setName(notification.name ?? '');
      setValues(configToValues(channelDef, notification.config));
      setEnabled(notification.enabled);
      setQuietHours(notification.quietHours ?? defaultQuietHours(timezone));
    } else {
      setName('');
      setValues({});
      setEnabled(true);
      setQuietHours(defaultQuietHours(timezone));
    }
  }, [open, channelDef, notification, timezone]);

  if (!channelDef) return null;

  const trimmedConfig = () =>
    Object.fromEntries(
      Object.entries(values)
        .map(([key, value]) => [key, value.trim()])
        .filter(([, value]) => value.length > 0)
    );

  const handleSubmit = async () => {
    if (isEdit && notification && onUpdate) {
      await onUpdate(notification.id, {
        name: name.trim() || undefined,
        config: trimmedConfig(),
        enabled,
        quietHours: quietHours.enabled ? quietHours : null,
      });
    } else {
      await onConnect({
        channel: channelDef.channel,
        name: name.trim() || undefined,
        config: trimmedConfig(),
        quietHours: quietHours.enabled ? quietHours : undefined,
      });
    }
    onOpenChange(false);
  };

  const handleDelete = async () => {
    if (!notification || !onDelete) return;
    await onDelete(notification.id);
    onOpenChange(false);
  };

  // The dialog stays open: the point of a test is to read the result and, if it
  // failed, fix the config right here.
  const handleTest = async () => {
    if (!notification || !onTest) return;
    await onTest(notification.id);
  };

  const requiredFilled = channelDef.fields
    .filter((field) => !field.optional)
    .every((field) => (values[field.key] ?? '').trim().length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Edit' : 'Connect'} {channelDef.label}
          </DialogTitle>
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

          {isEdit ? (
            <label className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 p-3 text-sm">
              <span>
                <span className="block font-medium">Enabled</span>
                <span className="block text-xs text-neutral-500">
                  Turn delivery to this destination on or off.
                </span>
              </span>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </label>
          ) : null}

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

        <DialogFooter className={isEdit ? 'sm:justify-between' : undefined}>
          {isEdit ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                <Trash2 className="size-4" />
                {isDeleting ? 'Deleting…' : 'Delete'}
              </Button>
              {onTest ? (
                <Button variant="outline" onClick={handleTest} disabled={isTesting}>
                  <Send className="size-4" />
                  {isTesting ? 'Sending…' : 'Send test'}
                </Button>
              ) : null}
            </div>
          ) : (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          )}
          <Button onClick={handleSubmit} disabled={!requiredFilled || isLoading}>
            {isLoading ? 'Saving…' : isEdit ? 'Save changes' : 'Connect'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConnectChannelDialog };
