import { LicenseFeature } from '@statter/utils';
import { BadRequestException } from '@nestjs/common';
import { setEditionState } from '../core/lib/edition-state';
import { useDeploymentMode } from '../core/lib/test-mode';
import { StatusPageInternalController } from './status-page-internal.controller';
import { StatusPageDomainService } from './services/status-page-domain.service';

describe('StatusPageInternalController allowed-domain', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  const setup = (verified: boolean) => {
    const isDomainAllowed = jest.fn().mockResolvedValue(verified);
    const controller = new StatusPageInternalController({
      isDomainAllowed,
    } as unknown as StatusPageDomainService);
    return { controller, isDomainAllowed };
  };

  const enterprise = () =>
    setEditionState({
      edition: 'enterprise',
      state: 'active',
      features: Object.values(LicenseFeature),
      expiresAt: null,
      graceEndsAt: null,
    });

  it('allows a verified domain on cloud as before', async () => {
    mode.set('cloud');
    expect(await setup(true).controller.isAllowedDomain('status.example.com')).toEqual({
      allowed: true,
    });
  });

  it('allows a verified domain on an enterprise instance', async () => {
    mode.set('self-hosted');
    enterprise();
    expect(await setup(true).controller.isAllowedDomain('status.example.com')).toEqual({
      allowed: true,
    });
  });

  it('answers like an unknown domain once the license is lost', async () => {
    mode.set('self-hosted');
    const { controller } = setup(true);
    await expect(controller.isAllowedDomain('status.example.com')).rejects.toThrow(
      BadRequestException
    );
  });
});
