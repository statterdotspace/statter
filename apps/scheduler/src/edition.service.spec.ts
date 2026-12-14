import { InstanceLicenseOrm } from '@statter/database';
import { Repository } from 'typeorm';
import { EditionService } from './edition.service';

const mockResolveEdition = jest.fn();
jest.mock('@statter/utils', () => ({
  ...jest.requireActual('@statter/utils'),
  resolveEdition: (...args: unknown[]) => mockResolveEdition(...args),
}));

const NOW = new Date('2026-06-01T12:00:00Z');

const setup = (row: Partial<InstanceLicenseOrm> | null) => {
  const repo = { findOne: jest.fn().mockResolvedValue(row) };
  return new EditionService(repo as unknown as Repository<InstanceLicenseOrm>);
};

const community = (state: string) => ({ edition: 'community', state, features: [] });

describe('EditionService', () => {
  beforeEach(() => mockResolveEdition.mockReset());

  it('treats a missing row as none/community', async () => {
    mockResolveEdition.mockReturnValue(community('none'));
    const result = await setup(null).resolve(NOW);

    expect(mockResolveEdition).toHaveBeenCalledWith({
      token: null,
      lastValidatedAt: null,
      revokedAt: null,
      now: NOW,
    });
    expect(result).toMatchObject({ edition: 'community', state: 'none', activated: false });
  });

  it.each([
    ['active', 'enterprise'],
    ['grace', 'enterprise'],
    ['revoked', 'community'],
  ])('passes the row to resolveEdition and returns %s', async (state, edition) => {
    const lastValidatedAt = new Date('2026-06-01T00:00:00Z');
    const revokedAt = state === 'revoked' ? new Date('2026-05-30T00:00:00Z') : null;
    mockResolveEdition.mockReturnValue({ edition, state, features: [] });

    const result = await setup({
      licenseToken: 'stl1.a.b',
      lastValidatedAt,
      revokedAt,
      activatedAt: lastValidatedAt,
    }).resolve(NOW);

    expect(mockResolveEdition).toHaveBeenCalledWith({
      token: 'stl1.a.b',
      lastValidatedAt,
      revokedAt,
      now: NOW,
    });
    expect(result).toMatchObject({ edition, state, activated: true });
  });

  it('a stored token that cannot be opened is a lost license, not none', async () => {
    const result = await setup({ licenseToken: 'enc:v1:wrong', activatedAt: null }).resolve(NOW);

    expect(mockResolveEdition).not.toHaveBeenCalled();
    expect(result).toMatchObject({ edition: 'community', state: 'invalid', activated: true });
  });

  it('an empty token string is none', async () => {
    mockResolveEdition.mockReturnValue(community('none'));
    const result = await setup({ licenseToken: '', activatedAt: null }).resolve(NOW);

    expect(result).toMatchObject({ state: 'none', activated: false });
  });
});
