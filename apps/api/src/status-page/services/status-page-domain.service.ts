import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { StatusPageDomainStatus, StatusPageOrm } from '@statter/database';
import { Resolver } from 'dns/promises';
import { StatusPageService } from './status-page.service';
import { formatDomain } from '../helpers/normalize-domain';

export interface DnsInstruction {
  type: 'CNAME' | 'TXT';
  name: string;
  value: string;
  description: string;
}

/**
 * Verifies that a customer really controls the domain they pointed at a status
 * page, and keeps `domainStatus` current.
 *
 * Two records are required. The TXT record proves ownership; the CNAME proves
 * traffic actually reaches our edge. Certificates are issued by that edge proxy
 * via on-demand ACME once the domain reports as ACTIVE here — the proxy asks
 * this API whether a hostname is allowed before it requests a certificate, so
 * nothing is issued for a domain we have not verified.
 */
@Injectable()
export class StatusPageDomainService {
  private readonly logger = new Logger(StatusPageDomainService.name);
  private readonly resolver = new Resolver();

  constructor(
    private readonly statusPageService: StatusPageService,
    private readonly configService: ConfigService
  ) {}

  private get edgeHostname(): string {
    return this.configService.get<string>('statusPage.edgeHostname') ?? 'edge.statter.space';
  }

  private get challengePrefix(): string {
    return this.configService.get<string>('statusPage.challengePrefix') ?? '_statter-challenge';
  }

  buildDnsInstructions(statusPage: StatusPageOrm): DnsInstruction[] {
    if (!statusPage.customDomain) return [];

    return [
      {
        type: 'CNAME',
        name: statusPage.customDomain,
        value: this.edgeHostname,
        description: 'Routes visitors to Statter and lets us issue a TLS certificate.',
      },
      {
        type: 'TXT',
        name: `${this.challengePrefix}.${statusPage.customDomain}`,
        value: statusPage.domainVerificationToken ?? '',
        description: 'Proves you control this domain. It can be removed once verified.',
      },
    ];
  }

  /**
   * Runs both DNS checks and persists the outcome. Never throws for DNS
   * failures — an unreachable record is an expected state, not an error.
   */
  async verify(statusPage: StatusPageOrm): Promise<StatusPageOrm> {
    if (!statusPage.customDomain || !statusPage.domainVerificationToken) {
      return statusPage;
    }

    const domain = formatDomain(statusPage.customDomain);
    const [txtOk, cnameOk] = await Promise.all([
      this.hasTxtToken(domain, statusPage.domainVerificationToken),
      this.pointsToEdge(domain),
    ]);

    const now = new Date();

    if (txtOk && cnameOk) {
      const updated = await this.statusPageService.updateById(statusPage.id, {
        domainStatus: StatusPageDomainStatus.ACTIVE,
        domainVerifiedAt: now,
        domainLastCheckedAt: now,
        domainError: null,
      });
      this.logger.log(`Custom domain verified: ${domain} (page=${statusPage.id})`);
      return updated ?? statusPage;
    }

    const missing = [
      !cnameOk ? `CNAME → ${this.edgeHostname}` : null,
      !txtOk ? `TXT at ${this.challengePrefix}.${domain}` : null,
    ].filter(Boolean);

    const updated = await this.statusPageService.updateById(statusPage.id, {
      domainStatus: StatusPageDomainStatus.VERIFYING,
      domainLastCheckedAt: now,
      domainError: `Waiting for DNS: ${missing.join(', ')}`,
    });

    return updated ?? statusPage;
  }

  private async hasTxtToken(domain: string, token: string): Promise<boolean> {
    try {
      const records = await this.resolver.resolveTxt(`${this.challengePrefix}.${domain}`);
      // Long TXT values arrive split into chunks; join before comparing.
      return records.some((chunks) => chunks.join('').trim() === token);
    } catch {
      return false;
    }
  }

  /**
   * Accepts either a CNAME pointing at the edge, or A/AAAA records matching the
   * edge's addresses — apex domains cannot carry a CNAME, so many customers use
   * ALIAS/flattened records that resolve to the same addresses.
   */
  private async pointsToEdge(domain: string): Promise<boolean> {
    const edge = this.edgeHostname;

    try {
      const cnames = await this.resolver.resolveCname(domain);
      if (cnames.some((value) => formatDomain(value) === formatDomain(edge))) {
        return true;
      }
    } catch {
      // No CNAME — fall through to the address comparison.
    }

    try {
      const [domainAddresses, edgeAddresses] = await Promise.all([
        this.resolveAddresses(domain),
        this.resolveAddresses(edge),
      ]);

      if (!edgeAddresses.length || !domainAddresses.length) return false;
      return domainAddresses.some((address) => edgeAddresses.includes(address));
    } catch {
      return false;
    }
  }

  private async resolveAddresses(hostname: string): Promise<string[]> {
    const [v4, v6] = await Promise.all([
      this.resolver.resolve4(hostname).catch(() => [] as string[]),
      this.resolver.resolve6(hostname).catch(() => [] as string[]),
    ]);
    return [...v4, ...v6];
  }

  /**
   * Re-checks domains that are still waiting on DNS. Propagation can take
   * hours, so this keeps polling instead of asking the customer to come back
   * and press verify.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async recheckPendingDomains(): Promise<void> {
    const batchSize =
      this.configService.get<number>('statusPage.domainVerificationBatchSize') ?? 20;

    const pages = await this.statusPageService.findPendingDomainVerifications(batchSize);
    if (!pages.length) return;

    for (const page of pages) {
      await this.verify(page);
    }

    this.logger.debug(`Re-checked ${pages.length} pending custom domain(s)`);
  }

  /**
   * Answers the edge proxy's "may I issue a certificate for this host?" probe.
   * Only verified domains on published pages qualify.
   */
  async isDomainAllowed(hostname: string): Promise<boolean> {
    const page = await this.statusPageService.findByCustomDomain(formatDomain(hostname));
    return Boolean(page && page.isPublished && page.domainStatus === StatusPageDomainStatus.ACTIVE);
  }
}
