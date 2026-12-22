// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Check, Copy } from 'lucide-react';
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
import type { GitlabAppForm } from '@/proprietary/entities/integration';
import { ProviderDialogTitle } from '../../shared/ui/provider-dialog-title';

interface ConnectGitlabAppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<GitlabAppForm>;
  onSubmit: () => void;
  isSubmitting: boolean;
  allowSelfHosted: boolean;
  redirectUri: string;
  isCopied: boolean;
  onCopyRedirectUri: () => void;
}

const ConnectGitlabAppDialog = ({
  open,
  onOpenChange,
  form,
  onSubmit,
  isSubmitting,
  allowSelfHosted,
  redirectUri,
  isCopied,
  onCopyRedirectUri,
}: ConnectGitlabAppDialogProps) => {
  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <ProviderDialogTitle provider="gitlab">GitLab Provider</ProviderDialogTitle>
          <DialogDescription>
            Create an OAuth application in your own GitLab, then paste its credentials here.
          </DialogDescription>
        </DialogHeader>

        <form
          id="connect-gitlab-app-form"
          className="flex flex-col gap-5 px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>
              In GitLab open your profile settings → <strong>Applications</strong> and add a new
              application.
            </li>
            <li>
              Name it <strong>Statter</strong> and set the Redirect URI to the address below.
            </li>
            <li>
              Tick <strong>Confidential</strong> and the scopes <code>api</code> and{' '}
              <code>read_user</code>.
            </li>
            <li>Save it and paste the Application ID and Secret here.</li>
          </ol>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="gitlab-redirect-uri">Redirect URI</FieldLabel>
            <div className="relative">
              <Input
                id="gitlab-redirect-uri"
                readOnly
                value={redirectUri}
                className="pr-10 font-mono text-xs"
                onFocus={(event) => event.target.select()}
              />
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Copy redirect URI"
                className="absolute top-1/2 right-1 -translate-y-1/2"
                onClick={onCopyRedirectUri}
              >
                {isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="gitlab-name">Name</FieldLabel>
              <Input id="gitlab-name" placeholder="GitLab" {...form.register('name')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor="gitlab-url"
                hint={
                  allowSelfHosted
                    ? 'gitlab.com, or the URL of your self-managed GitLab.'
                    : 'Self-managed GitLab is available from the Business plan.'
                }
              >
                GitLab URL
              </FieldLabel>
              <Input id="gitlab-url" {...form.register('baseUrl')} />
              {errors.baseUrl?.message ? (
                <p className="text-xs text-destructive">{errors.baseUrl.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="gitlab-application-id">Application ID</FieldLabel>
              <Input
                id="gitlab-application-id"
                autoComplete="off"
                {...form.register('applicationId')}
              />
              {errors.applicationId?.message ? (
                <p className="text-xs text-destructive">{errors.applicationId.message}</p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="gitlab-application-secret">Application Secret</FieldLabel>
              <Input
                id="gitlab-application-secret"
                type="password"
                autoComplete="off"
                {...form.register('applicationSecret')}
              />
              {errors.applicationSecret?.message ? (
                <p className="text-xs text-destructive">{errors.applicationSecret.message}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor="gitlab-groups"
              hint="Only projects of these groups are offered when adding a target. Leave empty for all projects you can access."
            >
              Group names (optional)
            </FieldLabel>
            <Input
              id="gitlab-groups"
              placeholder="acme, platform/infra"
              {...form.register('groups')}
            />
            {errors.groups?.message ? (
              <p className="text-xs text-destructive">{errors.groups.message}</p>
            ) : null}
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="connect-gitlab-app-form" disabled={isSubmitting}>
            {isSubmitting ? 'Redirecting to GitLab…' : 'Configure GitLab App'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConnectGitlabAppDialog };
