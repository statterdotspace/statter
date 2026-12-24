'use client';

import { Copy } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import { Switch } from '@statter/ui/components/switch';
import type { OAuthProviderId, OAuthProviderSettings } from '@/entities/instance-settings';
import { SecretInput } from '@/shared/ui/secret-input';
import { useUpdateOAuthProvider } from '../model/use-update-oauth-provider';

interface UpdateOAuthProviderFormProps {
  provider: OAuthProviderId;
  settings: OAuthProviderSettings;
}

const UpdateOAuthProviderForm = ({ provider, settings }: UpdateOAuthProviderFormProps) => {
  const {
    label,
    form,
    patch,
    savedSecretState,
    callbackUrl,
    copyCallbackUrl,
    needsPassword,
    currentPassword,
    setCurrentPassword,
    validationError,
    isSaving,
    submit,
  } = useUpdateOAuthProvider(provider, settings);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Sign in with {label}</span>
        <Switch checked={form.enabled} onCheckedChange={(enabled) => patch({ enabled })} />
      </label>

      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={`${provider}-callback`}>
          Callback URL (add it in the {label} console)
        </FieldLabel>
        <div className="flex items-center gap-2">
          <Input id={`${provider}-callback`} readOnly value={callbackUrl} />
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={`Copy ${label} callback URL`}
            onClick={() => void copyCallbackUrl()}
          >
            <Copy className="size-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={`${provider}-client-id`}>Client ID</FieldLabel>
        <Input
          id={`${provider}-client-id`}
          autoComplete="off"
          spellCheck={false}
          value={form.clientId}
          onChange={(event) => patch({ clientId: event.target.value })}
        />
      </div>

      <SecretInput
        id={`${provider}-client-secret`}
        label="Client secret"
        stored={savedSecretState.clientSecret}
        value={form.clientSecret}
        onChange={(clientSecret) => patch({ clientSecret })}
        disabled={isSaving}
      />

      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={`${provider}-redirect`}>Custom callback URL (optional)</FieldLabel>
        <Input
          id={`${provider}-redirect`}
          autoComplete="off"
          placeholder="Leave empty for the default"
          value={form.redirectUri}
          onChange={(event) => patch({ redirectUri: event.target.value })}
        />
      </div>

      {needsPassword ? (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${provider}-current-password`}>Current password</FieldLabel>
          <Input
            id={`${provider}-current-password`}
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Confirm with your password to change credentials. Skip it if your account has none.
          </p>
        </div>
      ) : null}

      {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}

      <div>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : `Save ${label}`}
        </Button>
      </div>
    </form>
  );
};

export { UpdateOAuthProviderForm };
