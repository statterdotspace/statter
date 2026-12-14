import { ExecutionContext, NotFoundException } from '@nestjs/common';
import { StatusPageDomainStatus, StatusPageOrm } from '@statter/database';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { setEditionState } from '../../core/lib/edition-state';
import { LicenseFeature } from '@statter/utils';
import { StatusPageService } from '../services/status-page.service';
import { PublicStatusPageExistsGuard } from './public-status-page-exists.guard';

const page = {
  id: 'p1',
  slug: 'acme',
  isPublished: true,
  customDomain: 'status.acme.io',
  domainStatus: StatusPageDomainStatus.ACTIVE,
} as StatusPageOrm;

describe('PublicStatusPageExistsGuard custom domain', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  const run = async (request: Record<string, unknown>) => {
    const service = {
      findBySlug: jest.fn().mockResolvedValue(page),
      findByCustomDomain: jest.fn().mockResolvedValue(page),
    };
    const guard = new PublicStatusPageExistsGuard(service as unknown as StatusPageService);
    const req = { headers: { host: 'status.acme.io' }, params: {}, ...request };
    const context = { switchToHttp: () => ({ getRequest: () => req }) } as ExecutionContext;
    return { service, req, result: guard.canActivate(context) };
  };

  it('cloud: serves a verified custom domain (unchanged)', async () => {
    mode.set('cloud');
    const { result, req } = await run({});
    await expect(result).resolves.toBe(true);
    expect((req as { statusPage?: StatusPageOrm }).statusPage).toBe(page);
  });

  it('self-hosted community: custom domain answers 404, slug still works', async () => {
    mode.set('self-hosted');
    const byHost = await run({});
    await expect(byHost.result).rejects.toBeInstanceOf(NotFoundException);
    expect(byHost.service.findByCustomDomain).not.toHaveBeenCalled();

    const bySlug = await run({ params: { slug: 'acme' } });
    await expect(bySlug.result).resolves.toBe(true);
  });

  it('self-hosted with a custom-domain license: serves the domain again', async () => {
    mode.set('self-hosted');
    setEditionState({
      edition: 'enterprise',
      state: 'active',
      features: [LicenseFeature.STATUS_PAGE_CUSTOM_DOMAIN],
      expiresAt: null,
      graceEndsAt: null,
    });
    const { result } = await run({});
    await expect(result).resolves.toBe(true);
  });
});
