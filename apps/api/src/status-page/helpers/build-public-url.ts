import { StatusPageDomainStatus, StatusPageOrm } from '@statter/database';

/**
 * Canonical public URL for a page. A verified custom domain wins — that is the
 * address customers were given — otherwise the page lives under the shared
 * host at `/status/<slug>`.
 */
export const buildPublicStatusPageUrl = (
  statusPage: Pick<StatusPageOrm, 'slug' | 'customDomain' | 'domainStatus'>,
  publicBaseUrl: string
): string => {
  if (statusPage.customDomain && statusPage.domainStatus === StatusPageDomainStatus.ACTIVE) {
    return `https://${statusPage.customDomain}`;
  }

  return `${publicBaseUrl.replace(/\/$/, '')}/status/${statusPage.slug}`;
};
