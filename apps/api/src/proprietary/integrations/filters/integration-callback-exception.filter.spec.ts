// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  ArgumentsHost,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationCallbackErrorCode } from '../lib/integration-callback-error-code';
import { IntegrationCallbackExceptionFilter } from './integration-callback-exception.filter';

const setup = (slug?: string) => {
  const response = { redirect: jest.fn() };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ workspace: slug ? { slug } : undefined }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  const config = { get: jest.fn().mockReturnValue('https://app.example.com') };
  const filter = new IntegrationCallbackExceptionFilter(config as unknown as ConfigService);
  return { filter, host, response };
};

const redirectOf = (exception: unknown, slug: string | null = 'acme') => {
  const { filter, host, response } = setup(slug ?? undefined);
  filter.catch(exception, host);
  return response.redirect.mock.calls[0][0] as string;
};

describe('IntegrationCallbackExceptionFilter', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(Object.values(IntegrationCallbackErrorCode))(
    'redirects with the code %s carried by the exception',
    (code) => {
      expect(redirectOf(new HttpException(code, 400))).toBe(
        `https://app.example.com/acme/integrations?error=${code}`
      );
    }
  );

  it('keeps the code whatever status carries it', () => {
    expect(redirectOf(new HttpException(IntegrationCallbackErrorCode.PLAN_LIMIT, 403))).toContain(
      'error=plan_limit'
    );
  });

  it('maps Nest 401 and 403 exceptions to unauthorized and forbidden', () => {
    expect(redirectOf(new UnauthorizedException())).toContain('error=unauthorized');
    expect(redirectOf(new ForbiddenException('Not your workspace'))).toContain('error=forbidden');
  });

  it('falls back to failed for other Nest exceptions without leaking their message', () => {
    const url = redirectOf(new NotFoundException('Workspace not found'));

    expect(url).toContain('error=failed');
    expect(url).not.toContain('Workspace');
  });

  it('falls back to failed for an HttpException with an unrelated string', () => {
    const url = redirectOf(new HttpException('database password is hunter2', 500));

    expect(url).toContain('error=failed');
    expect(url).not.toContain('hunter2');
  });

  it('answers failed and logs an exception that is not an HttpException', () => {
    const error = new Error('boom');

    expect(redirectOf(error)).toContain('error=failed');
    expect(Logger.prototype.error).toHaveBeenCalledWith('Integration callback failed', error);
  });

  it('does not log HTTP exceptions', () => {
    redirectOf(new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 400));

    expect(Logger.prototype.error).not.toHaveBeenCalled();
  });

  it('redirects to the root when there is no workspace', () => {
    expect(
      redirectOf(new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 400), null)
    ).toBe('https://app.example.com/?integrationError=state_invalid');
  });
});
