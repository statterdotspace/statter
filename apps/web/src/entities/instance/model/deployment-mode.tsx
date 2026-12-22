'use client';

import { createContext, useContext } from 'react';
import type { DeploymentMode } from './types';

const DeploymentModeContext = createContext<DeploymentMode>('cloud');

interface DeploymentModeProviderProps {
  deploymentMode: DeploymentMode;
  children: React.ReactNode;
}

/** The root layout reads `DEPLOYMENT_MODE` on the server and passes it down; no request involved. */
const DeploymentModeProvider = ({ deploymentMode, children }: DeploymentModeProviderProps) => (
  <DeploymentModeContext.Provider value={deploymentMode}>{children}</DeploymentModeContext.Provider>
);

const useDeploymentMode = () => {
  const deploymentMode = useContext(DeploymentModeContext);

  return {
    deploymentMode,
    isCloud: deploymentMode === 'cloud',
    isSelfHosted: deploymentMode === 'self-hosted',
  };
};

export { DeploymentModeProvider, useDeploymentMode };
