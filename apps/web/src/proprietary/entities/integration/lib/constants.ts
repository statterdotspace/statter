// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { GithubIcon, GitlabIcon, JiraIcon, LinearIcon } from '@/shared/ui/icons';
import type { StatusDotMeta } from '@/shared/ui/list-meta';
import type {
  IntegrationConnectionStatus,
  IntegrationDeliveryFilter,
  IntegrationDeliveryVariant,
  IntegrationDeliveryStatus,
  IntegrationProvider,
} from '../model/types';

export const INTEGRATION_PROVIDERS: IntegrationProvider[] = ['github', 'gitlab', 'jira', 'linear'];

export type IntegrationProviderIcon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

export interface IntegrationProviderMeta {
  name: string;
  /** The tracker's own name, for "Opening GitHub…" and "Connect GitHub". */
  shortName: string;
  icon: IntegrationProviderIcon;
  description: string;
  /** What connecting it gives you, in one sentence. */
  pitch: string;
  /** How the workspace authorizes it — shown before anything is created. */
  authHint: string;
}

export const integrationProviderMeta: Record<IntegrationProvider, IntegrationProviderMeta> = {
  github: {
    name: 'GitHub Issues',
    shortName: 'GitHub',
    icon: GithubIcon,
    description: 'Create issues in GitHub repositories',
    pitch:
      'Incidents become issues in your repositories; closing, reopening or reassigning one shows up on the incident.',
    authHint: 'A GitHub App you own · Issues and Metadata only',
  },
  gitlab: {
    name: 'GitLab Issues',
    shortName: 'GitLab',
    icon: GitlabIcon,
    description: 'Create issues in GitLab projects',
    pitch:
      'Incidents become issues in your projects; their state and assignee are synced back to the incident.',
    authHint: 'Your own OAuth application · api and read_user scopes',
  },
  jira: {
    name: 'Jira',
    shortName: 'Jira',
    icon: JiraIcon,
    description: 'Create issues in Jira projects',
    pitch: 'File incidents into Jira projects.',
    authHint: '',
  },
  linear: {
    name: 'Linear',
    shortName: 'Linear',
    icon: LinearIcon,
    description: 'Create issues in Linear teams',
    pitch: 'File incidents into Linear teams.',
    authHint: '',
  },
};

export const INTEGRATION_REQUIRED_PLAN = 'Premium';

export const integrationDeliveryFilterOptions: {
  value: IntegrationDeliveryFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All' },
  { value: 'succeeded', label: 'Delivered' },
  { value: 'pending', label: 'Pending' },
  { value: 'dead', label: 'Failed' },
];

export const integrationContainerLabel: Record<IntegrationProvider, string> = {
  github: 'Repository',
  gitlab: 'Project',
  jira: 'Project',
  linear: 'Team',
};

/**
 * One dot per connection. Green files issues, amber is waiting on you, red has
 * stopped filing until it is reconnected, grey is switched off by the plan.
 */
export const integrationConnectionStatusMeta: Record<IntegrationConnectionStatus, StatusDotMeta> = {
  active: { label: 'Connected', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  needs_reauth: {
    label: 'Needs reconnecting',
    dotClass: 'bg-destructive',
    textClass: 'text-destructive',
  },
  suspended: {
    label: 'Suspended',
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
  pending_setup: {
    label: 'Setup not finished',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
};

/** An active connection whose last call to the tracker failed. */
export const integrationDegradedStatusMeta: StatusDotMeta = {
  label: 'Last call failed',
  dotClass: 'bg-amber-500',
  textClass: 'text-amber-700 dark:text-amber-400',
};

export const GITHUB_DEFAULT_URL = 'https://github.com';
export const GITLAB_DEFAULT_URL = 'https://gitlab.com';

export const integrationCallbackErrorMessage: Record<string, string> = {
  state_invalid: 'The setup link expired or was already used — start again.',
  forbidden: 'This setup was started by another user.',
  invalid_code: 'The tracker returned an invalid code — start again.',
  conversion_failed: 'GitHub did not create the app — start again.',
  installation_not_owned: 'That installation does not belong to the app created for this setup.',
  installation_failed: 'Could not finish installing the app — try again.',
  plan_limit: 'Your plan has no room for another connection.',
  unauthorized: 'Sign in again to finish the setup.',
  oauth_exchange_failed:
    'GitLab did not accept the authorization — check the Application ID, secret and Redirect URI, then try again.',
  oauth_identity_failed: 'Authorized, but GitLab did not return your account — try again.',
  failed: 'Something went wrong while connecting the tracker.',
};

export const integrationDeliveryVariantLabel: Record<IntegrationDeliveryVariant, string> = {
  create_issue: 'Create issue',
  add_comment: 'Comment',
  resolve_issue: 'Resolve',
};

export const integrationDeliveryStatusMeta: Record<
  IntegrationDeliveryStatus | 'retrying',
  StatusDotMeta
> = {
  pending: {
    label: 'Queued',
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
  in_flight: { label: 'Sending', dotClass: 'bg-primary', textClass: 'text-muted-foreground' },
  retrying: {
    label: 'Retrying',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  succeeded: { label: 'Delivered', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  dead: { label: 'Failed', dotClass: 'bg-destructive', textClass: 'text-destructive' },
};
