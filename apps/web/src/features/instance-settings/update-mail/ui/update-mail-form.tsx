'use client';

import { Alert, AlertDescription, AlertTitle } from '@statter/ui/components/alert';
import { Button } from '@statter/ui/components/button';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import { NativeSelect, NativeSelectOption } from '@statter/ui/components/native-select';
import { Switch } from '@statter/ui/components/switch';
import {
  MAIL_DRIVER_LABELS,
  type MailDriver,
  type MailSettings,
} from '@/entities/instance-settings';
import { SecretInput } from '@/shared/ui/secret-input';
import { useUpdateMail } from '../model/use-update-mail';

interface UpdateMailFormProps {
  mail: MailSettings;
}

const DRIVERS = Object.keys(MAIL_DRIVER_LABELS) as MailDriver[];

const UpdateMailForm = ({ mail }: UpdateMailFormProps) => {
  const {
    form,
    patch,
    savedSecretState,
    needsPassword,
    currentPassword,
    setCurrentPassword,
    validationError,
    testFailure,
    canForce,
    outcome,
    isSaving,
    submit,
    saveAnyway,
  } = useUpdateMail(mail);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor="mail-driver">Delivery</FieldLabel>
        <NativeSelect
          id="mail-driver"
          value={form.driver}
          onChange={(event) => patch({ driver: event.target.value as MailDriver })}
        >
          {DRIVERS.map((driver) => (
            <NativeSelectOption key={driver} value={driver}>
              {MAIL_DRIVER_LABELS[driver]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {form.driver === 'log' ? (
        <Alert>
          <AlertTitle>Emails are not sent</AlertTitle>
          <AlertDescription>
            With this driver nothing leaves the server: verification codes are written to the API
            log only. Pick Resend or SMTP to deliver email.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="mail-from">From address</FieldLabel>
          <Input
            id="mail-from"
            type="email"
            autoComplete="off"
            placeholder="noreply@example.com"
            value={form.fromEmail}
            onChange={(event) => patch({ fromEmail: event.target.value })}
          />
        </div>
      )}

      {form.driver === 'resend' ? (
        <SecretInput
          id="mail-resend-key"
          label="Resend API key"
          stored={savedSecretState.resendApiKey}
          value={form.resendApiKey}
          onChange={(resendApiKey) => patch({ resendApiKey })}
          disabled={isSaving}
        />
      ) : null}

      {form.driver === 'smtp' ? (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="mail-smtp-host">SMTP host</FieldLabel>
              <Input
                id="mail-smtp-host"
                autoComplete="off"
                placeholder="smtp.example.com"
                value={form.smtpHost}
                onChange={(event) => patch({ smtpHost: event.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="mail-smtp-port">Port</FieldLabel>
              <Input
                id="mail-smtp-port"
                inputMode="numeric"
                value={form.smtpPort}
                onChange={(event) => patch({ smtpPort: event.target.value.replace(/\D/g, '') })}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="mail-smtp-user">Username</FieldLabel>
            <Input
              id="mail-smtp-user"
              autoComplete="off"
              value={form.smtpUser}
              onChange={(event) => patch({ smtpUser: event.target.value })}
            />
          </div>
          <SecretInput
            id="mail-smtp-password"
            label="Password"
            stored={savedSecretState.smtpPassword}
            value={form.smtpPassword}
            onChange={(smtpPassword) => patch({ smtpPassword })}
            disabled={isSaving}
          />
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Implicit TLS (usually port 465)</span>
            <Switch
              checked={form.smtpSecure}
              onCheckedChange={(smtpSecure) => patch({ smtpSecure })}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Require STARTTLS</span>
            <Switch
              checked={form.smtpRequireTls}
              onCheckedChange={(smtpRequireTls) => patch({ smtpRequireTls })}
            />
          </label>
        </>
      ) : null}

      {needsPassword ? (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="mail-current-password">Current password</FieldLabel>
          <Input
            id="mail-current-password"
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

      {testFailure ? (
        <Alert variant="destructive">
          <AlertTitle>The test email failed ({testFailure})</AlertTitle>
          <AlertDescription>
            <p>Nothing was saved.</p>
            {canForce ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={saveAnyway}
                disabled={isSaving}
              >
                Save anyway
              </Button>
            ) : (
              <p>This host is blocked and cannot be saved.</p>
            )}
          </AlertDescription>
        </Alert>
      ) : null}

      {outcome ? (
        <p className="text-sm text-muted-foreground">
          Last save: test email{' '}
          {outcome.status === 'sent'
            ? 'sent'
            : outcome.status === 'failed'
              ? `failed (${outcome.code ?? 'unknown'}), saved anyway`
              : 'skipped'}
          .
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save mail settings'}
        </Button>
      </div>
    </form>
  );
};

export { UpdateMailForm };
