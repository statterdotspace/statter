import { isSelfHosted } from '@statter/utils';
import { COMMUNITY_TIER } from '../types';
import { getSelfHostedTier } from './get-effective-plan';

/**
 * Wording of an entitlement error depends on the deployment: cloud talks about
 * plans (the exact legacy texts are passed in and returned verbatim), self-hosted
 * talks about an Enterprise license.
 */
export const entitlementMessage = (cloud: string, selfHosted: string): string =>
  isSelfHosted() ? selfHosted : cloud;

export const requiresLicenseMessage = (cloud: string, what: string): string =>
  entitlementMessage(cloud, `An Enterprise license is required for ${what}`);

export const limitMessage = (cloud: string, noun: string, max: number): string =>
  restrictionMessage(cloud, `allows up to ${max} ${noun}`);

export const restrictionMessage = (cloud: string, restriction: string): string => {
  if (!isSelfHosted()) return cloud;
  return getSelfHostedTier() === COMMUNITY_TIER
    ? `The Community edition ${restriction}; an Enterprise license raises this limit`
    : `Your license ${restriction}`;
};
