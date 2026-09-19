import { registerAs } from '@nestjs/config';

/**
 * Settings for publicly hosted status pages.
 *
 * `edgeHostname` is the CNAME target customers point their own domain at. TLS
 * for those domains is issued by the edge proxy (on-demand ACME) once we mark
 * the domain verified — the API never handles certificates itself.
 */
export default registerAs('statusPage', () => ({
  /** Origin serving `/status/<slug>`, e.g. https://statter.space */
  publicBaseUrl: process.env['STATUS_PAGE_PUBLIC_BASE_URL'] ?? 'http://localhost:3330',
  /** CNAME target for customer domains. */
  edgeHostname: process.env['STATUS_PAGE_EDGE_HOSTNAME'] ?? 'edge.statter.space',
  /** Subdomain prefix that carries the ownership TXT record. */
  challengePrefix: process.env['STATUS_PAGE_CHALLENGE_PREFIX'] ?? '_statter-challenge',
  /** How many pages one cron tick re-checks. */
  domainVerificationBatchSize: Number(
    process.env['STATUS_PAGE_DOMAIN_VERIFICATION_BATCH_SIZE'] ?? 20
  ),
}));
