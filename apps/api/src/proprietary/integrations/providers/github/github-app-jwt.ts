// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createSign } from 'crypto';

const CLOCK_SKEW_SECONDS = 60;
const LIFETIME_SECONDS = 9 * 60;

const base64Url = (value: string | Buffer): string => Buffer.from(value).toString('base64url');

export const signGithubAppJwt = (
  appId: string,
  privateKey: string,
  nowMs: number = Date.now()
): string => {
  const now = Math.floor(nowMs / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({ iat: now - CLOCK_SKEW_SECONDS, exp: now + LIFETIME_SECONDS, iss: appId })
  );
  const signature = createSign('RSA-SHA256').update(`${header}.${payload}`).sign(privateKey);

  return `${header}.${payload}.${base64Url(signature)}`;
};
