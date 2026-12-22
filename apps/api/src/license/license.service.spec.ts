import { Repository } from 'typeorm';
import { InstanceLicenseOrm } from '@statter/database';
import { LicenseService } from './license.service';

describe('LicenseService', () => {
  const setup = () => {
    const update = jest.fn().mockResolvedValue(undefined);
    const service = new LicenseService({ update } as unknown as Repository<InstanceLicenseOrm>);
    return { service, update };
  };

  it('clears revokedAt and the last error on a successful validation', async () => {
    const { service, update } = setup();
    const at = new Date();
    await service.markValidated(at);
    expect(update).toHaveBeenCalledWith(1, {
      lastValidatedAt: at,
      lastValidationError: null,
      revokedAt: null,
    });
  });

  it('records a revocation with its error code', async () => {
    const { service, update } = setup();
    const at = new Date();
    await service.markRevoked(at);
    expect(update).toHaveBeenCalledWith(1, { revokedAt: at, lastValidationError: 'revoked' });
  });
});
