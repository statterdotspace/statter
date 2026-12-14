import axios from 'axios';
import { UnauthorizedException } from '@nestjs/common';
import { getOAuthProfile } from './oauth.utils';

jest.mock('axios');
const get = axios.get as jest.Mock;

const respond = (routes: Record<string, unknown>) =>
  get.mockImplementation(async (url: string) => {
    if (!(url in routes)) throw new Error(`unexpected ${url}`);
    const data = routes[url];
    if (data instanceof Error) throw data;
    return { data };
  });

describe('getOAuthProfile', () => {
  afterEach(() => get.mockReset());

  describe('github', () => {
    const USER = 'https://api.github.com/user';
    const EMAILS = 'https://api.github.com/user/emails';

    it('picks the verified primary address, never an unverified one', async () => {
      respond({
        [USER]: { login: 'octo', email: null },
        [EMAILS]: [
          { email: 'squat@example.com', primary: false, verified: false },
          { email: 'Real@Example.com', primary: true, verified: true },
        ],
      });
      expect((await getOAuthProfile('github', 't')).email).toBe('real@example.com');
    });

    it('rejects when only unverified addresses exist', async () => {
      respond({
        [USER]: { login: 'octo', email: null },
        [EMAILS]: [{ email: 'squat@example.com', primary: true, verified: false }],
      });
      await expect(getOAuthProfile('github', 't')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects when the email list cannot be read', async () => {
      respond({ [USER]: { login: 'octo', email: null }, [EMAILS]: new Error('403') });
      await expect(getOAuthProfile('github', 't')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('google', () => {
    const URL = 'https://openidconnect.googleapis.com/v1/userinfo';

    it('accepts a verified email, normalised', async () => {
      respond({ [URL]: { email: ' A@Example.com ', email_verified: true } });
      expect((await getOAuthProfile('google', 't')).email).toBe('a@example.com');
    });

    it.each([false, undefined, 'true'])('rejects email_verified=%p', async (flag) => {
      respond({ [URL]: { email: 'a@example.com', email_verified: flag } });
      await expect(getOAuthProfile('google', 't')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a missing email', async () => {
      respond({ [URL]: { email_verified: true } });
      await expect(getOAuthProfile('google', 't')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('gitlab', () => {
    const URL = 'https://gitlab.com/oauth/userinfo';

    it('requires a verified email', async () => {
      respond({ [URL]: { email: 'a@example.com', email_verified: false } });
      await expect(getOAuthProfile('gitlab', 't')).rejects.toBeInstanceOf(UnauthorizedException);
      respond({ [URL]: { email: 'a@example.com', email_verified: true, nickname: 'a' } });
      expect((await getOAuthProfile('gitlab', 't')).email).toBe('a@example.com');
    });
  });
});
