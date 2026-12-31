'use client';

import type { StatusPageSubscriberChannel } from '@/entities/status-page';
import {
  PlanGate,
  upgradeHint,
  useStatusPage,
  useStatusPageCapabilities,
} from '@/features/status-page';
import { StatusDot } from '@/shared/ui/list-meta';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Switch } from '@statter/ui/components/switch';

const CHANNEL_LABEL: Record<StatusPageSubscriberChannel, string> = {
  email: 'Email',
  slack: 'Slack',
  telegram: 'Telegram',
};

const CHANNEL_AVAILABLE = {
  label: 'Available',
  dotClass: 'bg-emerald-500',
  textClass: 'text-muted-foreground',
};

const CHANNEL_UNAVAILABLE = {
  label: 'Not available',
  dotClass: 'bg-muted-foreground/40',
  textClass: 'text-muted-foreground',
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
    <SettingsSection
      title="Subscriptions"
      description="Customers choose how they hear from you and manage their own subscription — nobody maintains a list by hand."
    >
      <SettingsRow
        label="Allow visitors to subscribe"
        description="Shows the subscribe control on the public page."
        align="end"
        asLabel
      >
        <Switch
          checked={statusPage.subscriptionsEnabled}
          onCheckedChange={(checked) => void update({ subscriptionsEnabled: checked })}
          disabled={isSaving}
        />
      </SettingsRow>

      {(['email', 'slack', 'telegram'] as const).map((channel) => {
        const capability = `${channel}Subscribers` as const;
        const available = capabilities?.[capability] ?? false;

        return (
          <PlanGate
            key={channel}
            variant="inline"
            className="pr-3"
            plan={upgradeHint(capabilities, capability)}
            title={`${CHANNEL_LABEL[channel]} subscriptions`}
            description={`Keep visitors informed with status updates through ${CHANNEL_LABEL[channel]}.`}
          >
            <SettingsRow label={`${CHANNEL_LABEL[channel]} subscriptions`} align="end">
              <StatusDot meta={available ? CHANNEL_AVAILABLE : CHANNEL_UNAVAILABLE} />
            </SettingsRow>
          </PlanGate>
        );
      })}
    </SettingsSection>
  );
};

export { SubscriptionSettings };
