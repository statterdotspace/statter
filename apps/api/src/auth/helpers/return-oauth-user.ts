import type { OAuthProfile, OAuthProvider } from '../types/oauth.types';
import { UnauthorizedException } from '@nestjs/common';
import { EnumUserProvider } from '@statter/database';
import { normalizeEmail } from '@statter/utils';

const mapProvider = (provider: OAuthProvider): EnumUserProvider => {
  if (provider === 'google') return EnumUserProvider.GOOGLE;
  if (provider === 'github') return EnumUserProvider.GITHUB;
  return EnumUserProvider.GITLAB;
};

export const returnOAuthUser = (
  provider: OAuthProvider,
  email: string | null,
  avatarUrl: string | null,
  username: string | null,
  firstName: string | null,
  lastName: string | null
): OAuthProfile => {
  if (!email?.trim()) {
    throw new UnauthorizedException('The sign-in provider did not return a verified email address');
  }

  return {
    email: normalizeEmail(email),
    avatarUrl,
    provider: mapProvider(provider),
    username: username ?? '',
    firstName: firstName ?? '',
    lastName,
  };
};
