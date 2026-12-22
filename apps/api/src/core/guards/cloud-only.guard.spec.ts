import { NotFoundException } from '@nestjs/common';
import { resetDeploymentModeForTests } from '@statter/utils';
import { CloudOnlyGuard } from './cloud-only.guard';

describe('CloudOnlyGuard', () => {
  const guard = new CloudOnlyGuard();
  const original = process.env['DEPLOYMENT_MODE'];

  afterEach(() => {
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
  });

  it('lets requests through in cloud mode', () => {
    process.env['DEPLOYMENT_MODE'] = 'cloud';
    resetDeploymentModeForTests();
    expect(guard.canActivate()).toBe(true);
  });

  it('defaults to cloud when the mode is unset', () => {
    delete process.env['DEPLOYMENT_MODE'];
    resetDeploymentModeForTests();
    expect(guard.canActivate()).toBe(true);
  });

  it('answers 404 in self-hosted mode', () => {
    process.env['DEPLOYMENT_MODE'] = 'self-hosted';
    resetDeploymentModeForTests();
    expect(() => guard.canActivate()).toThrow(NotFoundException);
  });
});
