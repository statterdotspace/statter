import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InternalApiKeyGuard } from './internal-api-key.guard';

const KEY = 'k'.repeat(16) + 'z'.repeat(16);

const run = (header: unknown) => {
  const guard = new InternalApiKeyGuard({ getOrThrow: () => KEY } as unknown as ConfigService);
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ headers: { 'x-internal-api-key': header } }) }),
  } as unknown as ExecutionContext;
  return () => guard.canActivate(context);
};

describe('InternalApiKeyGuard', () => {
  it('accepts the configured key', () => {
    expect(run(KEY)()).toBe(true);
  });

  it.each([undefined, '', 'wrong', KEY + 'x', KEY.slice(0, -1)])('rejects %p', (value) => {
    expect(run(value)).toThrow(UnauthorizedException);
  });
});
