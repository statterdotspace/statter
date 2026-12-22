import { parseDeploymentMode, type DeploymentMode } from '@statter/utils';

/**
 * Server-only: `DEPLOYMENT_MODE` is not NEXT_PUBLIC, so it is read at request time, never baked
 * into the build, and one image serves both editions. Client code gets it from
 * `useDeploymentMode()`, which the root layout seeds. Unset means `cloud`.
 */
export const getServerDeploymentMode = (): DeploymentMode =>
  parseDeploymentMode(process.env.DEPLOYMENT_MODE);
