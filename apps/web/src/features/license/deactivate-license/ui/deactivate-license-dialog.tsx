'use client';

import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@statter/ui/components/dialog';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import { useDeactivateLicense } from '../model/use-deactivate-license';

const DeactivateLicenseDialog = () => {
  const {
    open,
    setOpen,
    code,
    setCode,
    codeSent,
    otpLength,
    canDeactivate,
    requestCode,
    isRequestingCode,
    deactivate,
    isDeactivating,
  } = useDeactivateLicense();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        Deactivate license
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Deactivate license</DialogTitle>
          <DialogDescription>
            This instance returns to the Community edition and Enterprise features turn off. The
            activation is released so the key can be used elsewhere. After deactivation this
            instance returns to Community. History older than 30 days is pruned by the daily
            retention job.
          </DialogDescription>
        </DialogHeader>

        {codeSent ? (
          <div className="flex flex-col gap-1.5 px-6 py-5">
            <FieldLabel htmlFor="deactivate-license-code">Verification code</FieldLabel>
            <Input
              id="deactivate-license-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={otpLength}
              placeholder="123456"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            />
          </div>
        ) : null}

        <DialogFooter>
          {codeSent ? (
            <Button
              type="button"
              variant="destructive"
              onClick={deactivate}
              disabled={!canDeactivate || isDeactivating}
            >
              {isDeactivating ? 'Deactivating...' : 'Deactivate'}
            </Button>
          ) : (
            <Button type="button" onClick={requestCode} disabled={isRequestingCode}>
              {isRequestingCode ? 'Sending...' : 'Send verification code'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { DeactivateLicenseDialog };
