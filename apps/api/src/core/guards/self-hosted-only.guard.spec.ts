import { NotFoundException } from '@nestjs/common';
import { resetDeploymentModeForTests } from '@statter/utils';
import { SelfHostedOnlyGuard } from './self-hosted-only.guard';

describe('SelfHostedOnlyGuard', () => {
  const guard = new SelfHostedOnlyGuard();
  const original = process.env['DEPLOYMENT_MODE'];

  afterEach(() => {
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
  });

  it('answers 404 in cloud mode', () => {
    process.env['DEPLOYMENT_MODE'] = 'cloud';
    resetDeploymentModeForTests();
    expect(() => guard.canActivate()).toThrow(NotFoundException);
  });

  it('lets requests through in self-hosted mode', () => {
    process.env['DEPLOYMENT_MODE'] = 'self-hosted';
    resetDeploymentModeForTests();
    expect(guard.canActivate()).toBe(true);
  });
});
