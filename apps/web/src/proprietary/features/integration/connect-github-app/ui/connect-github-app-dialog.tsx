// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Clock, FolderGit2, KeyRound, Webhook } from 'lucide-react';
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
import type { GithubAppForm } from '@/proprietary/entities/integration';
import { ProviderDialogTitle } from '../../shared/ui/provider-dialog-title';
import { IntegrationScene } from '../../shared/ui/integration-scene';
import {
  FieldError,
  FormSection,
  IntegrationPreviewCard,
  PreviewBadge,
  PreviewRow,
  SwitchRow,
} from '../../shared/ui/integration-preview-card';

interface ConnectGithubAppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<GithubAppForm>;
  isOrganization: boolean;
  onOrganizationChange: (checked: boolean) => void;
  preview: { host: string; owner: string };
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
  preview,
  onSubmit,
  isSubmitting,
  allowSelfHosted,
}: ConnectGithubAppDialogProps) => {
  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <ProviderDialogTitle provider="github">Connect GitHub</ProviderDialogTitle>
          <DialogDescription>
            You create a GitHub App in your own account and install it on the repositories Statter
            may file issues into. The app stays yours — you can remove it in GitHub at any time.
          </DialogDescription>
        </DialogHeader>

        <form
          id="connect-github-app-form"
          noValidate
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_18rem]"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex min-w-0 flex-col gap-6">
            <FormSection step={1} title="Where" description="The GitHub your repositories live on.">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="github-app-url">GitHub URL</FieldLabel>
                <Input
                  id="github-app-url"
                  aria-invalid={Boolean(errors.baseUrl)}
                  aria-describedby="github-app-url-hint github-app-url-error"
                  {...form.register('baseUrl')}
                />
                <p id="github-app-url-hint" className="text-xs text-muted-foreground">
                  {allowSelfHosted
                    ? 'github.com, or the URL of your GitHub Enterprise Server.'
                    : 'Only github.com on this plan — GitHub Enterprise Server needs the Business plan.'}
                </p>
                <FieldError id="github-app-url-error">{errors.baseUrl?.message}</FieldError>
              </div>
            </FormSection>

            <FormSection step={2} title="Owner" description="Who the GitHub App belongs to.">
              <SwitchRow
                title="Create it under an organization"
                description="Otherwise it is created under your personal account."
                control={<Switch checked={isOrganization} onCheckedChange={onOrganizationChange} />}
              />
              {isOrganization ? (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="github-app-org">Organization name</FieldLabel>
                  <Input
                    id="github-app-org"
                    placeholder="acme"
                    aria-invalid={Boolean(errors.org)}
                    aria-describedby="github-app-org-hint github-app-org-error"
                    {...form.register('org')}
                  />
                  <p id="github-app-org-hint" className="text-xs text-muted-foreground">
                    You need to be allowed to create apps in it — usually an owner.
                  </p>
                  <FieldError id="github-app-org-error">{errors.org?.message}</FieldError>
                </div>
              ) : null}
            </FormSection>

            <FormSection step={3} title="What happens next">
              <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
                <li>{preview.host} opens with the app already filled in — confirm it.</li>
                <li>Install it on the repositories Statter may file into.</li>
                <li>You come back here and add a target.</li>
              </ol>
            </FormSection>
          </div>

          <IntegrationPreviewCard
            scene={<IntegrationScene variant="connection" provider="github" state="pending" />}
            badge={<PreviewBadge>{preview.host}</PreviewBadge>}
            title="Your GitHub App"
            subtitle={`Created under ${preview.owner}`}
          >
            <PreviewRow icon={KeyRound}>
              Permissions: <span className="text-foreground">Issues</span> (read &amp; write) and{' '}
              <span className="text-foreground">Metadata</span> (read). Nothing else.
            </PreviewRow>
            <PreviewRow icon={FolderGit2}>
              Only the repositories you install it on are visible to Statter.
            </PreviewRow>
            <PreviewRow icon={Webhook}>
              Sends issue events back, so closing or reassigning an issue shows on the incident.
            </PreviewRow>
            <PreviewRow icon={Clock}>Unfinished setups are removed after an hour.</PreviewRow>
          </IntegrationPreviewCard>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="connect-github-app-form" disabled={isSubmitting}>
            {isSubmitting ? 'Redirecting to GitHub…' : 'Continue on GitHub'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConnectGithubAppDialog };
