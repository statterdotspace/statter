// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomBytes } from 'crypto';
import { IntegrationConnectionOrm, IntegrationProvider } from '@statter/database';
import { parseKeyring } from '@statter/utils';
import { NotificationRuleService } from '../../../notifications/services/notification-rule.service';
import { providerError, unsafeUrlError } from '../../../core/lib/safe-http';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { sealCredentials } from '../lib/integration-secrets';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';
import { IntegrationTargetController } from './integration-target.controller';

const keys = `k1:${randomBytes(32).toString('base64')}`;
const connection = {
  id: 'conn-1',
  workspaceId: 'ws-1',
  provider: IntegrationProvider.GITHUB,
} as IntegrationConnectionOrm;

const setup = () => {
  const provider = {
    displayName: 'GitHub',
    listContainers: jest.fn(),
    listFieldOptions: jest.fn(),
  };
  const controller = new IntegrationTargetController(
    {
      findWithSecretsByIdAndWorkspaceId: jest.fn().mockResolvedValue({
        ...connection,
        baseUrl: null,
        settings: {},
        credentials: sealCredentials({ appId: '42' }, parseKeyring(keys)),
      }),
    } as unknown as IntegrationConnectionService,
    {} as IntegrationTargetService,
    {} as NotificationRuleService,
    { get: jest.fn().mockReturnValue(provider) } as unknown as IssueTrackerRegistry,
    { get: jest.fn().mockReturnValue(keys) } as unknown as ConfigService,
    {} as EventEmitter2
  );
  return { controller, provider };
};

describe('IntegrationTargetController provider failures', () => {
  it.each([
    ['a provider 404', providerError('GET api.github.com/x responded 404', 404)],
    ['a provider 500', providerError('responded 500', 500)],
    ['a network failure', providerError('network error', null)],
    ['an unsafe URL', unsafeUrlError('Not a valid URL')],
  ])('answers 422 with a generic message for %s when browsing containers', async (_case, error) => {
    const { controller, provider } = setup();
    provider.listContainers.mockRejectedValue(error);

    const failure = await controller
      .listContainers('conn-1', connection, {} as never)
      .catch((caught: unknown) => caught);

    expect(failure).toBeInstanceOf(UnprocessableEntityException);
    expect((failure as UnprocessableEntityException).getStatus()).toBe(422);
    expect((failure as Error).message).not.toContain('api.github.com');
  });

  it('answers 422 and names the provider for a field lookup the tracker refused', async () => {
    const { controller, provider } = setup();
    provider.listFieldOptions.mockRejectedValue(providerError('responded 404', 404));

    await expect(controller.listFieldOptions('conn-1', 'acme/api', connection)).rejects.toThrow(
      'GitHub could not find this, or the connection cannot see it'
    );
  });
});
