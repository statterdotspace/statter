import { registerAs } from '@nestjs/config';

export default registerAs('statusPage', () => ({
  publicBaseUrl: process.env['STATUS_PAGE_PUBLIC_BASE_URL'] ?? 'http://localhost:3333',
  edgeHostname: process.env['STATUS_PAGE_EDGE_HOSTNAME'] ?? 'edge.statter.space',
  challengePrefix: process.env['STATUS_PAGE_CHALLENGE_PREFIX'] ?? '_statter-challenge',
  domainVerificationBatchSize: Number(
    process.env['STATUS_PAGE_DOMAIN_VERIFICATION_BATCH_SIZE'] ?? 20
  ),
}));
