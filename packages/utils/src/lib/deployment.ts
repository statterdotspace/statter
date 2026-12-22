export type DeploymentMode = 'cloud' | 'self-hosted';

const DEPLOYMENT_MODES: readonly DeploymentMode[] = ['cloud', 'self-hosted'];

export function parseDeploymentMode(raw: string | undefined): DeploymentMode {
  const value = raw?.trim();
  if (!value) return 'cloud';
  if ((DEPLOYMENT_MODES as readonly string[]).includes(value)) return value as DeploymentMode;
  throw new Error(
    `Invalid DEPLOYMENT_MODE "${value}". Expected one of: ${DEPLOYMENT_MODES.join(', ')}`
  );
}

let cachedMode: DeploymentMode | undefined;

export function getDeploymentMode(): DeploymentMode {
  cachedMode ??= parseDeploymentMode(process.env['DEPLOYMENT_MODE']);
  return cachedMode;
}

export const isCloud = (): boolean => getDeploymentMode() === 'cloud';

export const isSelfHosted = (): boolean => getDeploymentMode() === 'self-hosted';

export function resetDeploymentModeForTests(): void {
  cachedMode = undefined;
}
