// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Check, Clock, Copy, FolderGit2, KeyRound, Webhook } from 'lucide-react';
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
import { IntegrationScene } from '../../shared/ui/integration-scene';
import {
  FieldError,
  FormSection,
  IntegrationPreviewCard,
  PreviewBadge,
  PreviewRow,
} from '../../shared/ui/integration-preview-card';

interface ConnectGitlabAppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<GitlabAppForm>;
  preview: { host: string; groups: string[] };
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
  preview,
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <ProviderDialogTitle provider="gitlab">Connect GitLab</ProviderDialogTitle>
          <DialogDescription>
            Create an OAuth application in your own GitLab, paste its credentials here, then
            authorize it. The application stays yours.
          </DialogDescription>
        </DialogHeader>

        <form
          id="connect-gitlab-app-form"
          noValidate
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_18rem]"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex min-w-0 flex-col gap-6">
            <FormSection
              step={1}
              title="Create the application in GitLab"
              description="Profile settings → Applications → Add new application."
            >
              <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
                <li>
                  Name it <strong className="text-foreground">Statter</strong> and paste the
                  Redirect URI below.
                </li>
                <li>
                  Tick <strong className="text-foreground">Confidential</strong> and the scopes{' '}
                  <code className="text-foreground">api</code> and{' '}
                  <code className="text-foreground">read_user</code>.
                </li>
                <li>Save it — GitLab shows the Application ID and Secret.</li>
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
                    aria-label={isCopied ? 'Redirect URI copied' : 'Copy redirect URI'}
                    className="absolute top-1/2 right-1 -translate-y-1/2"
                    onClick={onCopyRedirectUri}
                  >
                    {isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
                  </Button>
                </div>
              </div>
            </FormSection>

            <FormSection
              step={2}
              title="Paste its credentials"
              description="The secret is stored encrypted and never shown again."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="gitlab-application-id">Application ID</FieldLabel>
                  <Input
                    id="gitlab-application-id"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.applicationId)}
                    aria-describedby="gitlab-application-id-error"
                    {...form.register('applicationId')}
                  />
                  <FieldError id="gitlab-application-id-error">
                    {errors.applicationId?.message}
                  </FieldError>
                </div>
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="gitlab-application-secret">Application Secret</FieldLabel>
                  <Input
                    id="gitlab-application-secret"
                    type="password"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.applicationSecret)}
                    aria-describedby="gitlab-application-secret-error"
                    {...form.register('applicationSecret')}
                  />
                  <FieldError id="gitlab-application-secret-error">
                    {errors.applicationSecret?.message}
                  </FieldError>
                </div>
              </div>
            </FormSection>

            <FormSection step={3} title="Details" description="All optional.">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="gitlab-name">Name</FieldLabel>
                  <Input id="gitlab-name" placeholder="GitLab" {...form.register('name')} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="gitlab-url">GitLab URL</FieldLabel>
                  <Input
                    id="gitlab-url"
                    aria-invalid={Boolean(errors.baseUrl)}
                    aria-describedby="gitlab-url-hint gitlab-url-error"
                    {...form.register('baseUrl')}
                  />
                  <p id="gitlab-url-hint" className="text-xs text-muted-foreground">
                    {allowSelfHosted
                      ? 'gitlab.com, or your self-managed GitLab.'
                      : 'Only gitlab.com on this plan — self-managed needs Business.'}
                  </p>
                  <FieldError id="gitlab-url-error">{errors.baseUrl?.message}</FieldError>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="gitlab-groups">Limit to groups</FieldLabel>
                <Input
                  id="gitlab-groups"
                  placeholder="acme, platform/infra"
                  aria-invalid={Boolean(errors.groups)}
                  aria-describedby="gitlab-groups-hint gitlab-groups-error"
                  {...form.register('groups')}
                />
                <p id="gitlab-groups-hint" className="text-xs text-muted-foreground">
                  Only projects of these groups are offered as targets. Empty = every project you
                  can access.
                </p>
                <FieldError id="gitlab-groups-error">{errors.groups?.message}</FieldError>
              </div>
            </FormSection>
          </div>

          <IntegrationPreviewCard
            scene={<IntegrationScene variant="connection" provider="gitlab" state="pending" />}
            badge={<PreviewBadge>{preview.host}</PreviewBadge>}
            title="Your GitLab OAuth application"
            subtitle="Authorized as you, in the next step"
          >
            <PreviewRow icon={KeyRound}>
              Scopes <span className="text-foreground">api</span> and{' '}
              <span className="text-foreground">read_user</span> — issues are filed as the account
              that authorizes it.
            </PreviewRow>
            <PreviewRow icon={FolderGit2}>
              {preview.groups.length ? (
                <>
                  Targets limited to{' '}
                  <span className="text-foreground">{preview.groups.join(', ')}</span>.
                </>
              ) : (
                'Any project the account can access can become a target.'
              )}
            </PreviewRow>
            <PreviewRow icon={Webhook}>
              Statter registers a webhook on each target project to follow the issue.
            </PreviewRow>
            <PreviewRow icon={Clock}>Unfinished setups are removed after an hour.</PreviewRow>
          </IntegrationPreviewCard>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="connect-gitlab-app-form" disabled={isSubmitting}>
            {isSubmitting ? 'Redirecting to GitLab…' : 'Authorize on GitLab'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConnectGitlabAppDialog };
