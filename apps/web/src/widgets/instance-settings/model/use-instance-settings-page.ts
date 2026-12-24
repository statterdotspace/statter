'use client';

import { OAUTH_PROVIDER_LABELS, useInstanceSettings, type OAuthProviderId } from '@/entities/instance-settings';

const PROVIDERS = Object.keys(OAUTH_PROVIDER_LABELS) as OAuthProviderId[];

export const useInstanceSettingsPage = () => {
  const query = useInstanceSettings();
  const settings = query.data;

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    settings,
    providers: PROVIDERS.map((provider) => ({
      id: provider,
      label: OAUTH_PROVIDER_LABELS[provider],
    })),
    canTestMail: !!settings?.mail.configured && settings.mail.driver !== 'log',
  };
};
