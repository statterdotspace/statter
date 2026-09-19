'use client';

import { Bell } from 'lucide-react';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  NativeSelect,
} from '@statter/ui/components';
import type { PublicComponent, StatusPageSubscriberChannel } from '@/lib/status-page';
import { useSubscribeToStatusPage } from './use-subscribe-to-status-page';

interface SubscribeDialogProps {
  slug: string;
  channels: StatusPageSubscriberChannel[];
  components: PublicComponent[];
}

const CHANNEL_LABEL: Record<StatusPageSubscriberChannel, string> = {
  email: 'Email',
  slack: 'Slack',
  telegram: 'Telegram',
};

const CHANNEL_PLACEHOLDER: Record<StatusPageSubscriberChannel, string> = {
  email: 'you@example.com',
  slack: 'https://hooks.slack.com/services/…',
  telegram: '123456789',
};

const CHANNEL_HINT: Record<StatusPageSubscriberChannel, string> = {
  email: 'We send a confirmation link before anything else.',
  slack: 'Create an incoming webhook in Slack and paste its URL.',
  telegram: 'Start a chat with our bot, then paste the chat id it replies with.',
};

const SubscribeDialog = ({ slug, channels, components }: SubscribeDialogProps) => {
  const subscribe = useSubscribeToStatusPage(slug, channels);

  if (channels.length === 0) return null;

  const channel = subscribe.form.watch('channel');
  const selected = subscribe.selectedComponentIds;

  return (
    <Dialog open={subscribe.isOpen} onOpenChange={subscribe.handleOpenChange}>
      <DialogTrigger render={<Button size="sm" className="gap-2" />}>
        <Bell className="size-4" />
        Subscribe
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Get status updates</DialogTitle>
        </DialogHeader>

        {subscribe.result ? (
          <div className="space-y-2 px-6 py-5 text-sm">
            <p className="font-medium">
              {subscribe.result === 'confirmed'
                ? 'You are subscribed.'
                : 'Almost done — check your inbox.'}
            </p>
            <p className="text-muted-foreground">
              {subscribe.result === 'confirmed'
                ? 'Updates will arrive on this channel as incidents are published.'
                : 'We sent a confirmation link. Nothing is sent until you confirm.'}
            </p>
          </div>
        ) : (
          <form
            id="subscribe-form"
            className="space-y-3 px-6 py-5"
            onSubmit={subscribe.handleSubmit}
          >
            {channels.length > 1 ? (
              <div className="flex flex-col gap-1">
                <Label htmlFor="subscribe-channel">How would you like to hear from us?</Label>
                <NativeSelect id="subscribe-channel" {...subscribe.form.register('channel')}>
                  {channels.map((value) => (
                    <option key={value} value={value}>
                      {CHANNEL_LABEL[value]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <Label htmlFor="subscribe-target">{CHANNEL_LABEL[channel]}</Label>
              <Input
                id="subscribe-target"
                placeholder={CHANNEL_PLACEHOLDER[channel]}
                {...subscribe.form.register('target')}
              />
              <p className="text-muted-foreground text-xs">{CHANNEL_HINT[channel]}</p>
              {subscribe.form.formState.errors.target ? (
                <p className="text-destructive text-xs">
                  {subscribe.form.formState.errors.target.message}
                </p>
              ) : null}
            </div>

            {components.length > 1 ? (
              <div className="flex flex-col gap-1">
                <Label>Components</Label>
                <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-lg border p-2">
                  {components.map((component) => (
                    <label
                      key={component.id}
                      className="hover:bg-muted/50 flex items-center gap-2 rounded px-2 py-1 text-sm"
                    >
                      <Checkbox
                        checked={selected.includes(component.id)}
                        onCheckedChange={() => subscribe.toggleComponent(component.id)}
                      />
                      {component.name}
                    </label>
                  ))}
                </div>
                <p className="text-muted-foreground text-xs">
                  Leave all unchecked to follow the whole page, including components added later.
                </p>
              </div>
            ) : null}
          </form>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => subscribe.handleOpenChange(false)}>
            {subscribe.result ? 'Close' : 'Cancel'}
          </Button>
          {subscribe.result ? null : (
            <Button type="submit" form="subscribe-form" disabled={subscribe.isSubmitting}>
              {subscribe.isSubmitting ? 'Subscribing...' : 'Subscribe'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { SubscribeDialog };
