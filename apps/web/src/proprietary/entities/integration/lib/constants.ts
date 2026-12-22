// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { GithubIcon, GitlabIcon, JiraIcon, LinearIcon } from '@/shared/ui/icons';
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
  icon: IntegrationProviderIcon;
  description: string;
}

export const integrationProviderMeta: Record<IntegrationProvider, IntegrationProviderMeta> = {
  github: {
    name: 'GitHub Issues',
    icon: GithubIcon,
    description: 'Create issues in GitHub repositories',
  },
  gitlab: {
    name: 'GitLab Issues',
    icon: GitlabIcon,
    description: 'Create issues in GitLab projects',
  },
  jira: { name: 'Jira', icon: JiraIcon, description: 'Create issues in Jira projects' },
  linear: { name: 'Linear', icon: LinearIcon, description: 'Create issues in Linear teams' },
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

export const integrationStatusLabel: Record<IntegrationConnectionStatus, string> = {
  active: 'Active',
  needs_reauth: 'Needs re-auth',
  suspended: 'Suspended by plan',
  pending_setup: 'Setup not finished',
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

export const integrationDeliveryStatusLabel: Record<IntegrationDeliveryStatus, string> = {
  pending: 'Pending',
  in_flight: 'Sending',
  succeeded: 'Delivered',
  dead: 'Failed',
};
