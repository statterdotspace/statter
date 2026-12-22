import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { StatusPageOrm, StatusPageVisibility } from '@statter/database';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { StatusPageAccessGuard } from './status-page-access.guard';

describe('StatusPageAccessGuard in self-hosted community', () => {
  const mode = useDeploymentMode();
  beforeEach(() => mode.set('self-hosted'));
  afterEach(mode.restore);

  const check = (statusPage: Partial<StatusPageOrm>, ip = '203.0.113.9') => {
    const request = { statusPage, ip, headers: {}, cookies: {} };
    const context = { switchToHttp: () => ({ getRequest: () => request }) } as ExecutionContext;
    return new StatusPageAccessGuard().canActivate(context);
  };

  it('keeps enforcing the IP allowlist when the license is gone', async () => {
    await expect(
      check({ visibility: StatusPageVisibility.IP_RESTRICTED, ipAllowlist: ['10.0.0.0/8'] })
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps enforcing the password when the license is gone', async () => {
    await expect(
      check({ visibility: StatusPageVisibility.PASSWORD, passwordHash: 'hash' })
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
