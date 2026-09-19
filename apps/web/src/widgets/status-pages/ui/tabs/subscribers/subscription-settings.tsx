'use client';

import type { StatusPageSubscriberChannel } from '@/entities/status-page';
import {
  PlanGate,
  upgradeHint,
  useStatusPage,
  useStatusPageCapabilities,
} from '@/features/status-page';
import { Badge } from '@statter/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Switch } from '@statter/ui/components/switch';

const CHANNEL_LABEL: Record<StatusPageSubscriberChannel, string> = {
  email: 'Email',
  slack: 'Slack',
  telegram: 'Telegram',
};

interface SubscriptionSettingsProps {
  statusPage: NonNullable<ReturnType<typeof useStatusPage>['statusPage']>;
  update: ReturnType<typeof useStatusPage>['update'];
  isSaving: boolean;
  capabilities: ReturnType<typeof useStatusPageCapabilities>['capabilities'];
}

const SubscriptionSettings = ({
  statusPage,
  update,
  isSaving,
  capabilities,
}: SubscriptionSettingsProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Subscriptions</CardTitle>
        <CardDescription>
          Customers choose how they hear from you and manage their own subscription — nobody
          maintains a list by hand.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>
            Allow visitors to subscribe
            <span className="text-muted-foreground block text-xs">
              Shows the subscribe control on the public page.
            </span>
          </span>
          <Switch
            checked={statusPage.subscriptionsEnabled}
            onCheckedChange={(checked) => void update({ subscriptionsEnabled: checked })}
            disabled={isSaving}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          {(['email', 'slack', 'telegram'] as const).map((channel) => {
            const capability = `${channel}Subscribers` as const;
            const available = capabilities?.[capability] ?? false;

            return (
              <PlanGate
                key={channel}
                plan={upgradeHint(capabilities, capability)}
                title={`${CHANNEL_LABEL[channel]} subscriptions`}
                description={`Keep visitors informed with status updates through ${CHANNEL_LABEL[channel]}.`}
              >
                <Badge variant={available ? 'secondary' : 'outline'} className="gap-1">
                  {CHANNEL_LABEL[channel]}
                </Badge>
              </PlanGate>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export { SubscriptionSettings };
