import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IntegrationCallbackStateGuard } from './integration-callback-state.guard';
import { IntegrationStateService } from '../services/integration-state.service';
import { InvalidStateError } from '../lib/integration-state';

const payload = {
  connectionId: 'conn-1',
  workspaceId: 'ws-1',
  userId: 'user-1',
  nonce: 'n',
  expiresAt: Date.now() + 1000,
  purpose: 'manifest' as const,
};

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => () => undefined,
  }) as unknown as ExecutionContext;

const guardWith = (consume: jest.Mock, purposes: string[] = ['manifest']) =>
  new IntegrationCallbackStateGuard(
    { consume } as unknown as IntegrationStateService,
    { get: jest.fn().mockReturnValue(purposes) } as unknown as Reflector
  );

const requestFor = (userId: string, state: unknown = 'signed') => ({
  user: { id: userId },
  query: { state },
  params: {} as Record<string, string>,
  workspaceId: undefined as string | undefined,
});

describe('IntegrationCallbackStateGuard', () => {
  it('takes workspace and connection from the state, not from the query', async () => {
    const request = requestFor('user-1');

    await expect(
      guardWith(jest.fn().mockResolvedValue(payload)).canActivate(contextFor(request))
    ).resolves.toBe(true);
    expect(request.workspaceId).toBe('ws-1');
    expect(request.params['integrationId']).toBe('conn-1');
  });

  it('accepts either purpose a route lists and hands the PKCE data on', async () => {
    const request = requestFor('user-1') as ReturnType<typeof requestFor> & {
      integrationState?: unknown;
    };
    const consume = jest
      .fn()
      .mockResolvedValue({ ...payload, purpose: 'reauth', data: 'verifier' });

    await expect(
      guardWith(consume, ['oauth', 'reauth']).canActivate(contextFor(request))
    ).resolves.toBe(true);
    expect(request.integrationState).toEqual({ purpose: 'reauth', data: 'verifier' });
  });

  it('refuses a purpose the route does not list', async () => {
    const consume = jest.fn().mockResolvedValue({ ...payload, purpose: 'manifest' });

    await expect(
      guardWith(consume, ['oauth', 'reauth']).canActivate(contextFor(requestFor('user-1')))
    ).rejects.toMatchObject({ code: 'state_invalid' });
  });

  it('rejects another user holding the state with 403', async () => {
    const guard = guardWith(jest.fn().mockResolvedValue(payload));

    await expect(guard.canActivate(contextFor(requestFor('user-2')))).rejects.toMatchObject({
      code: 'forbidden',
      status: 403,
    });
  });

  it.each([['replayed'], ['expired'], ['signature']])('rejects a %s state', async (reason) => {
    const guard = guardWith(
      jest.fn().mockRejectedValue(new InvalidStateError(reason as 'expired'))
    );

    await expect(guard.canActivate(contextFor(requestFor('user-1')))).rejects.toMatchObject({
      code: 'state_invalid',
    });
  });

  it('rejects a state minted for the other step and a missing state', async () => {
    const consume = jest.fn().mockResolvedValue({ ...payload, purpose: 'install' });

    await expect(
      guardWith(consume).canActivate(contextFor(requestFor('user-1')))
    ).rejects.toMatchObject({ code: 'state_invalid' });
    await expect(
      guardWith(consume).canActivate(contextFor(requestFor('user-1', undefined)))
    ).rejects.toMatchObject({ code: 'state_invalid' });
  });

  it('leaves unauthenticated requests to the auth guard', async () => {
    await expect(guardWith(jest.fn()).canActivate(contextFor({}))).resolves.toBe(true);
  });
});
