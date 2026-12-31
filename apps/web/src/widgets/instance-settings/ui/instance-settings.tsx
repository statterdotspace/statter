'use client';

import { Alert, AlertDescription, AlertTitle } from '@statter/ui/components/alert';
import {
  SendTestMailButton,
  UpdateMailForm,
  UpdateOAuthProviderForm,
  UpdateRegistrationSwitch,
} from '@/features/instance-settings';
import { SettingsRow, SettingsSection, SettingsSkeleton } from '@/shared/ui/settings-layout';
import { useInstanceSettingsPage } from '../model/use-instance-settings-page';

/** A form that fills the row: kept to a readable width instead of a label/control split. */
const FormBlock = ({ children }: { children: React.ReactNode }) => (
  <div className="px-3 py-4">
    <div className="max-w-xl">{children}</div>
  </div>
);

const InstanceSettings = () => {
  const { isLoading, isError, settings, providers, canTestMail } = useInstanceSettingsPage();

  if (isLoading) {
    return <SettingsSkeleton sections={[2, 2, 1]} />;
  }

  if (isError || !settings) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load the instance settings</AlertTitle>
        <AlertDescription>Reload the page or try again in a moment.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-8 pb-4">
      <SettingsSection title="Mail">
        <FormBlock>
          <UpdateMailForm mail={settings.mail} />
        </FormBlock>
        <SettingsRow
          label="Test email"
          description="Sends a message to your own address using the saved settings."
          align="end"
        >
          <SendTestMailButton disabled={!canTestMail} />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Sign-in providers">
        {providers.map((provider) => (
          <FormBlock key={provider.id}>
            <UpdateOAuthProviderForm
              provider={provider.id}
              settings={settings.oauth[provider.id]}
            />
          </FormBlock>
        ))}
      </SettingsSection>

      <SettingsSection title="Registration">
        <div className="px-3 py-3">
          <UpdateRegistrationSwitch registrationOpen={settings.registrationOpen} />
        </div>
      </SettingsSection>
    </div>
  );
};

export { InstanceSettings };
