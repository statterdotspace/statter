// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationConnectionStatus, IntegrationProvider } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { setEditionState } from '../../../core/lib/edition-state';
import { useDeploymentMode } from '../../../core/lib/test-mode';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationEditionChangedListener } from './integration-edition-changed.listener';
import { IntegrationPlanChangedListener } from './integration-plan-changed.listener';

const connection = (id: string, status: IntegrationConnectionStatus, settings = {}) => ({
  id,
  status,
  provider: IntegrationProvider.GITHUB,
  baseUrl: null,
  settings,
});

const enterprise = {
  edition: 'enterprise',
  state: 'active',
  features: [LicenseFeature.ISSUE_TRACKER_INTEGRATIONS],
  expiresAt: null,
  graceEndsAt: null,
} as const;

describe('IntegrationEditionChangedListener', () => {
  const mode = useDeploymentMode();

  const run = async (connections: ReturnType<typeof connection>[]) => {
    const service = {
      findWorkspaceIdsWithConnections: jest.fn().mockResolvedValue(['ws-1']),
      findAllByWorkspaceId: jest.fn().mockResolvedValue(connections),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    const typed = service as unknown as IntegrationConnectionService;
    await new IntegrationEditionChangedListener(
      typed,
      new IntegrationPlanChangedListener(typed)
    ).handleEditionTierChanged({ from: 'community', to: 'community' });
    return service;
  };

  beforeEach(() => mode.set('self-hosted'));
  afterEach(mode.restore);

  it('suspends connections on community with the Enterprise wording', async () => {
    const { updateById } = await run([connection('a', IntegrationConnectionStatus.ACTIVE)]);
    expect(updateById).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({
        status: IntegrationConnectionStatus.SUSPENDED,
        lastError: 'Suspended: an Enterprise license is required',
        settings: expect.objectContaining({ suspendedFrom: 'active' }),
      })
    );
  });

  it('resumes suspended connections once a license is active again', async () => {
    setEditionState(enterprise);
    const { updateById } = await run([
      connection('a', IntegrationConnectionStatus.SUSPENDED, { suspendedFrom: 'active' }),
    ]);
    expect(updateById).toHaveBeenCalledWith('a', {
      status: IntegrationConnectionStatus.ACTIVE,
      settings: {},
      lastError: null,
      lastErrorAt: null,
    });
  });

  it('does nothing outside self-hosted', async () => {
    mode.set('cloud');
    const { updateById, findWorkspaceIdsWithConnections } = await run([
      connection('a', IntegrationConnectionStatus.ACTIVE),
    ]);
    expect(findWorkspaceIdsWithConnections).not.toHaveBeenCalled();
    expect(updateById).not.toHaveBeenCalled();
  });
});
