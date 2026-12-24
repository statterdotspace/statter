'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  buildOAuthPayload,
  firstIssue,
  hasSensitiveOAuthChange,
  isPasswordConfirmationError,
  oauthFormSchema,
  OAUTH_PROVIDER_LABELS,
  useSyncInstanceSettings,
  type OAuthFormState,
  type OAuthProviderId,
  type OAuthProviderSettings,
} from '@/entities/instance-settings';
import { getErrorMessage, instanceSettingsApi } from '@/shared/api';
import { usePasswordConfirmation } from '@/shared/lib/hooks/use-password-confirmation';
import { KEEP_SECRET } from '@/shared/lib/secret-field';

const toFormState = (settings: OAuthProviderSettings): OAuthFormState => ({
  enabled: settings.enabled,
  clientId: settings.clientId,
  clientSecret: KEEP_SECRET,
  redirectUri: settings.redirectUri ?? '',
});

export const useUpdateOAuthProvider = (
  provider: OAuthProviderId,
  settings: OAuthProviderSettings
) => {
  const sync = useSyncInstanceSettings();
  const confirmation = usePasswordConfirmation();
  const [form, setForm] = useState<OAuthFormState>(() => toFormState(settings));
  const [validationError, setValidationError] = useState<string | null>(null);

  const payload = buildOAuthPayload(form, settings);
  const needsPassword = confirmation.requested || hasSensitiveOAuthChange(payload, form);

  const mutation = useMutation({
    mutationFn: () =>
      instanceSettingsApi.updateOAuthProvider(provider, {
        ...buildOAuthPayload(form, settings),
        ...(needsPassword && confirmation.currentPassword
          ? { currentPassword: confirmation.currentPassword }
          : {}),
      }),
    onSuccess: async (next) => {
      await sync(next);
      setForm(toFormState(next.oauth[provider]));
      confirmation.reset();
      toast.success(`${OAUTH_PROVIDER_LABELS[provider]} sign-in saved`);
    },
    onError: (error) => {
      if (isPasswordConfirmationError(error)) {
        confirmation.request();
        toast.error('Enter your current password to confirm this change');
        return;
      }
      toast.error(getErrorMessage(error));
    },
  });

  const submit = () => {
    const problem = firstIssue(oauthFormSchema.safeParse({ redirectUri: form.redirectUri.trim() }));
    setValidationError(problem);
    if (problem) return;
    mutation.mutate();
  };

  const copyCallbackUrl = async () => {
    try {
      await navigator.clipboard.writeText(settings.callbackUrl);
      toast.success('Callback URL copied.');
    } catch {
      toast.error('Could not copy the callback URL.');
    }
  };

  return {
    label: OAUTH_PROVIDER_LABELS[provider],
    form,
    patch: (changes: Partial<OAuthFormState>) => setForm((current) => ({ ...current, ...changes })),
    savedSecretState: settings.secretState,
    callbackUrl: settings.callbackUrl,
    copyCallbackUrl,
    needsPassword,
    currentPassword: confirmation.currentPassword,
    setCurrentPassword: confirmation.setCurrentPassword,
    validationError,
    isSaving: mutation.isPending,
    submit,
  };
};
