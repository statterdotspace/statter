import { resetDeploymentModeForTests } from '@statter/utils';
import { resetEditionState } from './edition-state';

export const useDeploymentMode = () => {
  const original = process.env['DEPLOYMENT_MODE'];

  const set = (mode: 'cloud' | 'self-hosted') => {
    process.env['DEPLOYMENT_MODE'] = mode;
    resetDeploymentModeForTests();
  };

  const restore = () => {
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
    resetEditionState();
  };

  return { set, restore };
};
