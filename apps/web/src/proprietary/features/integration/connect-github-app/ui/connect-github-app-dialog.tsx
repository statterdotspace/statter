// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
} from '@statter/ui/components/dialog';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import { Switch } from '@statter/ui/components/switch';
import { ProviderDialogTitle } from '../../shared/ui/provider-dialog-title';
import type { GithubAppForm } from '@/proprietary/entities/integration';

interface ConnectGithubAppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<GithubAppForm>;
  isOrganization: boolean;
  onOrganizationChange: (checked: boolean) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  allowSelfHosted: boolean;
}

const ConnectGithubAppDialog = ({
  open,
  onOpenChange,
  form,
  isOrganization,
  onOrganizationChange,
  onSubmit,
  isSubmitting,
  allowSelfHosted,
}: ConnectGithubAppDialogProps) => {
  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <ProviderDialogTitle provider="github">GitHub Provider</ProviderDialogTitle>
          <DialogDescription>
            To connect GitHub you create a GitHub App in your own account and install it on the
            repositories Statter may file issues into. The app is yours: only Issues and Metadata
            permissions are requested, and you can remove it in GitHub at any time.
          </DialogDescription>
        </DialogHeader>

        <form
          id="connect-github-app-form"
          className="flex flex-col gap-4 px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor="github-app-url"
              hint={
                allowSelfHosted
                  ? 'github.com, or the URL of your GitHub Enterprise Server.'
                  : 'GitHub Enterprise Server is available from the Business plan.'
              }
            >
              GitHub URL
            </FieldLabel>
            <Input id="github-app-url" {...form.register('baseUrl')} />
            {errors.baseUrl?.message ? (
              <p className="text-xs text-destructive">{errors.baseUrl.message}</p>
            ) : null}
          </div>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="block font-medium">Organization?</span>
              <span className="block text-xs text-neutral-500">
                Create the app under an organization instead of your personal account.
              </span>
            </span>
            <Switch checked={isOrganization} onCheckedChange={onOrganizationChange} />
          </label>

          {isOrganization ? (
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="github-app-org">Organization name</FieldLabel>
              <Input id="github-app-org" placeholder="acme" {...form.register('org')} />
              {errors.org?.message ? (
                <p className="text-xs text-destructive">{errors.org.message}</p>
              ) : null}
            </div>
          ) : null}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="connect-github-app-form" disabled={isSubmitting}>
            {isSubmitting ? 'Redirecting to GitHub…' : 'Create GitHub App'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConnectGithubAppDialog };
