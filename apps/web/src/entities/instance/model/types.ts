export type DeploymentMode = 'cloud' | 'self-hosted';
export type InstanceEdition = 'cloud' | 'community' | 'enterprise';

export interface InstanceOauthProviders {
  google: boolean;
  github: boolean;
  gitlab: boolean;
}

export interface InstanceConfig {
  deploymentMode: DeploymentMode;
  edition: InstanceEdition;
  oauthProviders: InstanceOauthProviders;
  statusPageBaseUrl: string | null;
  registrationOpen: boolean;
  /** Self-hosted instance with no users yet: the first account becomes the administrator. */
  needsBootstrap: boolean;
  /** Outgoing email works; otherwise codes only reach the API log. */
  mailConfigured: boolean;
  uploadsEnabled: boolean;
  /** Licensed features unlocked on this instance. Always empty or all false in the cloud. */
  features: Record<string, boolean>;
}
