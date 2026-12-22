'use client';

import { Button } from '@statter/ui/components/button';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import { Textarea } from '@statter/ui/components/textarea';
import { useActivateLicense } from '../model/use-activate-license';

interface ActivateLicenseFormProps {
  onActivated?: () => void;
}

const ActivateLicenseForm = ({ onActivated }: ActivateLicenseFormProps) => {
  const {
    licenseKey,
    setLicenseKey,
    code,
    setCode,
    codeSent,
    canRequestCode,
    canActivate,
    otpLength,
    requestCode,
    isRequestingCode,
    activate,
    isActivating,
  } = useActivateLicense({ onActivated });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (canActivate) activate();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor="license-key">License key</FieldLabel>
        <Textarea
          id="license-key"
          rows={4}
          autoComplete="off"
          spellCheck={false}
          placeholder="stl1.…"
          value={licenseKey}
          onChange={(event) => setLicenseKey(event.target.value)}
          disabled={codeSent}
        />
      </div>

      {codeSent ? (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="license-code">Verification code</FieldLabel>
          <Input
            id="license-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={otpLength}
            placeholder="123456"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
          <p className="text-xs text-muted-foreground">
            Enter the code we emailed you. It expires in 5 minutes.
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {codeSent ? (
          <Button type="submit" disabled={!canActivate || isActivating}>
            {isActivating ? 'Activating...' : 'Activate license'}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={requestCode}
            disabled={!canRequestCode || isRequestingCode}
          >
            {isRequestingCode ? 'Sending...' : 'Send verification code'}
          </Button>
        )}
      </div>
    </form>
  );
};

export { ActivateLicenseForm };
