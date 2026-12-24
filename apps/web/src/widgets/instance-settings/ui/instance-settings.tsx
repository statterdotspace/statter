'use client';

import { Alert, AlertDescription, AlertTitle } from '@statter/ui/components/alert';
import { Card, CardContent, CardHeader } from '@statter/ui/components/card';
import { Separator } from '@statter/ui/components/separator';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  SendTestMailButton,
  UpdateMailForm,
  UpdateOAuthProviderForm,
  UpdateRegistrationSwitch,
} from '@/features/instance-settings';
import { useInstanceSettingsPage } from '../model/use-instance-settings-page';

const InstanceSettings = () => {
  const { isLoading, isError, settings, providers, canTestMail } = useInstanceSettingsPage();

  if (isLoading) {
    return <Skeleton className="h-64 rounded-xl" />;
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
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-0 text-lg font-semibold">Mail</CardHeader>
        <CardContent className="flex flex-col gap-4">
          <UpdateMailForm mail={settings.mail} />
          <Separator />
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Sends a message to your own address using the saved settings.
            </p>
            <div>
              <SendTestMailButton disabled={!canTestMail} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-0 text-lg font-semibold">Sign-in providers</CardHeader>
        <CardContent className="flex flex-col gap-6">
          {providers.map((provider, index) => (
            <div key={provider.id} className="flex flex-col gap-6">
              {index > 0 ? <Separator /> : null}
              <UpdateOAuthProviderForm
                provider={provider.id}
                settings={settings.oauth[provider.id]}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-0 text-lg font-semibold">Registration</CardHeader>
        <CardContent>
          <UpdateRegistrationSwitch registrationOpen={settings.registrationOpen} />
        </CardContent>
      </Card>
    </div>
  );
};

export { InstanceSettings };
