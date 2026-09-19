import { Injectable, Logger } from '@nestjs/common';
import {
  checkServerIdentity,
  connect,
  ConnectionOptions,
  DetailedPeerCertificate,
  PeerCertificate,
  TLSSocket,
} from 'tls';
import {
  CheckJobPayload,
  CheckResultPayload,
  DEFAULT_SSL_PORT,
  getSslWarnThresholds,
  SslChainLink,
  SslConfig,
  SslSnapshotPayload,
} from '@statter/utils';
import { Checker } from './checker.interface';
import { gradeTlsConfiguration, hasForwardSecrecy, parseHstsMaxAge } from '../lib/tls-grade';
import { timedRequest } from '../lib/timed-request';

const MS_IN_DAY = 24 * 60 * 60 * 1000;
/** Guards against a pathological chain (or a server looping its issuer). */
const MAX_CHAIN_DEPTH = 10;

interface TlsInspection {
  socket: TLSSocket;
  ocspStapled: boolean;
}

@Injectable()
export class SslCheckerService implements Checker {
  readonly type = 'ssl';
  private readonly logger = new Logger(SslCheckerService.name);

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const startedAt = Date.now();
    const config = (job.config ?? {}) as Partial<SslConfig>;
    const host = config.host;
    const port = config.port ?? DEFAULT_SSL_PORT;

    if (!host) {
      return this.buildResult(job, startedAt, 'down', null, 'SSL monitor missing host config');
    }

    let inspection: TlsInspection;
    try {
      inspection = await this.openInspectedSocket(host, port, job.timeoutMs);
    } catch (error) {
      const failure = error as Error & { isTimeout?: boolean };
      return this.buildResult(
        job,
        startedAt,
        failure.isTimeout ? 'timeout' : 'down',
        null,
        failure.message
      );
    }

    const { socket, ocspStapled } = inspection;
    const latencyMs = Date.now() - startedAt;

    try {
      const leaf = socket.getPeerCertificate(true);

      if (!leaf || Object.keys(leaf).length === 0 || !leaf.valid_to) {
        return this.buildResult(
          job,
          startedAt,
          'down',
          latencyMs,
          'No peer certificate presented'
        );
      }

      const chain = this.walkChain(leaf);
      const validTo = new Date(leaf.valid_to).getTime();

      if (Number.isNaN(validTo)) {
        return this.buildResult(
          job,
          startedAt,
          'down',
          latencyMs,
          `Invalid certificate expiry: ${leaf.valid_to}`
        );
      }

      const daysRemaining = Math.floor((validTo - Date.now()) / MS_IN_DAY);
      const expired = daysRemaining < 0;
      const hostnameMatch = checkServerIdentity(host, leaf) === undefined;
      const selfSigned = this.isSelfSigned(socket, chain);
      const protocol = socket.getProtocol();
      const cipher = socket.getCipher();
      const forwardSecrecy = hasForwardSecrecy(protocol, cipher?.name ?? null);

      const hsts = config.skipHsts ? { enabled: false, maxAge: null } : await this.probeHsts(host, port, job.timeoutMs);

      const grade = gradeTlsConfiguration({
        protocol,
        cipherName: cipher?.name ?? null,
        cipherBits: this.cipherBits(cipher),
        forwardSecrecy,
        hsts: hsts.enabled,
        hstsMaxAgeSeconds: hsts.maxAge,
        ocspStapled,
        selfSigned,
        hostnameMatch,
        expired,
        weakestKeyBits: this.weakestKeyBits(chain),
        signatureAlgorithms: chain
          .map((link) => (link.signatureAlgorithm ?? '').toLowerCase())
          .filter(Boolean),
      });

      const thresholds = getSslWarnThresholds(config);
      const thresholdCrossedDays = expired
        ? null
        : (thresholds.filter((days) => daysRemaining <= days).pop() ?? null);

      const snapshot: SslSnapshotPayload = {
        host,
        port,
        expiresAt: new Date(validTo).toISOString(),
        daysRemaining,
        subject: this.formatName(leaf.subject),
        issuer: this.formatName(leaf.issuer),
        fingerprint256: leaf.fingerprint256 ?? null,
        sans: this.parseSans(leaf.subjectaltname),
        chain,
        protocol,
        cipherName: cipher?.name ?? null,
        cipherBits: this.cipherBits(cipher),
        forwardSecrecy,
        hsts: hsts.enabled,
        hstsMaxAgeSeconds: hsts.maxAge,
        ocspStapled,
        selfSigned,
        hostnameMatch,
        grade: grade.grade,
        gradeScore: grade.score,
        gradeNotes: grade.notes,
        thresholdCrossedDays,
      };

      const failure = this.findHardFailure({
        config,
        leaf,
        chain,
        daysRemaining,
        expired,
        hostnameMatch,
        selfSigned,
        trustError: this.trustError(socket),
      });

      if (failure) {
        return this.buildResult(job, startedAt, 'down', latencyMs, failure, snapshot);
      }

      if (thresholdCrossedDays !== null) {
        return this.buildResult(
          job,
          startedAt,
          'degraded',
          latencyMs,
          `Certificate expires in ${daysRemaining} day(s) — CN=${snapshot.subject ?? '?'}`,
          snapshot
        );
      }

      return this.buildResult(job, startedAt, 'up', latencyMs, null, snapshot);
    } finally {
      socket.removeAllListeners();
      socket.destroy();
    }
  }

  /**
   * The one failure mode that is worth paging about immediately, if any:
   * an expired certificate, a hostname it does not cover, or — for pinned
   * hosts — a certificate nobody expected to see.
   */
  private findHardFailure(input: {
    config: Partial<SslConfig>;
    leaf: DetailedPeerCertificate;
    chain: SslChainLink[];
    daysRemaining: number;
    expired: boolean;
    hostnameMatch: boolean;
    selfSigned: boolean;
    trustError: string | null;
  }): string | null {
    if (input.expired) {
      const expiredLink = input.chain.find(
        (link) => link.validTo !== null && new Date(link.validTo).getTime() < Date.now()
      );
      const which = expiredLink?.subject ? ` (${expiredLink.subject})` : '';
      return `Certificate expired ${Math.abs(input.daysRemaining)} day(s) ago${which}`;
    }

    const pinned = input.config.pinnedFingerprint;
    if (pinned) {
      const actual = input.leaf.fingerprint256 ?? '';
      if (this.normaliseFingerprint(actual) !== this.normaliseFingerprint(pinned)) {
        return `Certificate fingerprint changed unexpectedly. Expected ${pinned}, got ${actual}`;
      }
      // A pinned host is trusted by its fingerprint, so a hostname mismatch
      // (common for internal certificates) is not a failure on its own.
      return null;
    }

    if (!input.hostnameMatch) {
      return `Certificate does not cover the requested hostname`;
    }

    // No pin and no public trust is what a browser shows a warning for, so it
    // is a failure rather than a note. Internal hosts opt out by pinning.
    if (input.trustError) {
      return input.selfSigned
        ? `Certificate is self-signed and not trusted (${input.trustError}). Pin its fingerprint to monitor it.`
        : `Certificate chain is not trusted (${input.trustError})`;
    }

    return null;
  }

  /**
   * The OpenSSL verification reason, if the chain failed to validate. Expiry
   * is reported separately and more precisely, so it is not repeated here.
   */
  private trustError(socket: TLSSocket): string | null {
    if (socket.authorized) return null;

    const reason = String(socket.authorizationError ?? '').trim();
    if (!reason) return null;
    if (reason.includes('CERT_HAS_EXPIRED')) return null;

    return reason;
  }

  /** Opens the socket and captures whether the server stapled an OCSP response. */
  private openInspectedSocket(host: string, port: number, timeoutMs: number): Promise<TlsInspection> {
    return new Promise<TlsInspection>((resolve, reject) => {
      let settled = false;
      let ocspStapled = false;

      const socket = connect({
        host,
        port,
        servername: host,
        timeout: timeoutMs,
        // Validation is performed explicitly below so a self-signed or expired
        // certificate is reported as a finding rather than a connection error.
        rejectUnauthorized: false,
        // Asks the server to staple its OCSP response. Supported at runtime but
        // absent from ConnectionOptions in the shipped @types/node.
        ...({ requestOCSP: true } as ConnectionOptions),
      });

      const fail = (message: string, isTimeout: boolean) => {
        if (settled) return;
        settled = true;
        socket.removeAllListeners();
        socket.destroy();
        reject(Object.assign(new Error(message), { isTimeout }));
      };

      // The event fires either way: a stapled response arrives as a Buffer,
      // and a server that staples nothing hands over null.
      socket.on('OCSPResponse', (response: Buffer | null) => {
        ocspStapled = Boolean(response && response.length > 0);
      });

      socket.once('secureConnect', () => {
        if (settled) return;
        settled = true;
        resolve({ socket, ocspStapled });
      });

      socket.once('timeout', () => fail(`TLS handshake timeout to ${host}:${port}`, true));
      socket.once('error', (error: Error) => fail(error.message, false));
    });
  }

  /**
   * Walks leaf → intermediates → root. Intermediates expire and roots get
   * distrusted, so reporting which link is the problem beats a generic
   * handshake failure.
   */
  private walkChain(leaf: DetailedPeerCertificate): SslChainLink[] {
    const links: SslChainLink[] = [];
    const seen = new Set<string>();
    let current: DetailedPeerCertificate | undefined = leaf;

    for (let depth = 0; current && depth < MAX_CHAIN_DEPTH; depth += 1) {
      const fingerprint = current.fingerprint256 ?? `depth-${depth}`;
      if (seen.has(fingerprint)) break;
      seen.add(fingerprint);

      const issuerName = this.formatName(current.issuer);
      const subjectName = this.formatName(current.subject);

      links.push({
        subject: subjectName,
        issuer: issuerName,
        validFrom: this.toIso(current.valid_from),
        validTo: this.toIso(current.valid_to),
        signatureAlgorithm: this.readSignatureAlgorithm(current),
        keyBits: current.bits ?? null,
        fingerprint256: current.fingerprint256 ?? null,
        isRoot: subjectName !== null && subjectName === issuerName,
      });

      const next: DetailedPeerCertificate | undefined = current.issuerCertificate;
      // The root is its own issuer — that self-reference terminates the walk.
      if (!next || next === current) break;
      current = next;
    }

    return links;
  }

  /**
   * A single HEAD-like request to read Strict-Transport-Security. Failure is
   * not fatal: HSTS only affects the grade, never whether the host is up.
   */
  private async probeHsts(
    host: string,
    port: number,
    timeoutMs: number
  ): Promise<{ enabled: boolean; maxAge: number | null }> {
    const url = port === DEFAULT_SSL_PORT ? `https://${host}/` : `https://${host}:${port}/`;

    try {
      const response = await timedRequest(url, { timeoutMs, maxBodyBytes: 0 });
      const header = response.headers['strict-transport-security'];
      const value = Array.isArray(header) ? header[0] : header;
      const maxAge = parseHstsMaxAge(value);

      return { enabled: Boolean(value), maxAge };
    } catch (error) {
      this.logger.debug(`HSTS probe failed for ${host}: ${(error as Error).message}`);
      return { enabled: false, maxAge: null };
    }
  }

  private isSelfSigned(socket: TLSSocket, chain: SslChainLink[]): boolean {
    // Node reports the OpenSSL reason both as a code and as an Error whose
    // message is that code, depending on release — normalise to a string.
    const reason = String(socket.authorizationError ?? '');
    if (reason.includes('DEPTH_ZERO_SELF_SIGNED_CERT') || reason.includes('SELF_SIGNED_CERT_IN_CHAIN')) {
      return true;
    }
    return chain.length === 1 && chain[0].isRoot;
  }

  private weakestKeyBits(chain: SslChainLink[]): number | null {
    const sizes = chain.map((link) => link.keyBits).filter((bits): bits is number => bits != null);
    return sizes.length > 0 ? Math.min(...sizes) : null;
  }

  private cipherBits(cipher: ReturnType<TLSSocket['getCipher']> | null): number | null {
    // Node reports the standard name (e.g. TLS_AES_256_GCM_SHA384) rather than
    // a bit count on modern versions, so derive it from the suite name.
    const name = (cipher?.name ?? '').toUpperCase();
    if (name.includes('256')) return 256;
    if (name.includes('128')) return 128;
    return null;
  }

  private parseSans(subjectaltname: string | undefined): string[] {
    if (!subjectaltname) return [];

    return subjectaltname
      .split(',')
      .map((entry) => entry.trim().replace(/^(DNS|IP Address):/i, ''))
      .filter(Boolean);
  }

  /**
   * A certificate's display name: CN when present, organisation otherwise.
   * Node types these as `Certificate`, which has no index signature, so the
   * lookup goes through an unknown-keyed view.
   */
  private formatName(name: PeerCertificate['subject'] | undefined): string | null {
    if (!name) return null;

    const fields = name as unknown as Record<string, unknown>;
    const cn = fields['CN'];
    if (typeof cn === 'string') return cn;

    const o = fields['O'];
    return typeof o === 'string' ? o : null;
  }

  private readSignatureAlgorithm(cert: DetailedPeerCertificate): string | null {
    // Not part of the public typings on every Node release, but present at runtime.
    const value = (cert as unknown as Record<string, unknown>)['asn1Curve'];
    const sigalg = (cert as unknown as Record<string, unknown>)['sigalg'];
    if (typeof sigalg === 'string') return sigalg;
    return typeof value === 'string' ? value : null;
  }

  private toIso(value: string | undefined): string | null {
    if (!value) return null;
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }

  private normaliseFingerprint(value: string): string {
    return value.replace(/:/g, '').trim().toLowerCase();
  }

  private buildResult(
    job: CheckJobPayload,
    startedAt: number,
    status: CheckResultPayload['status'],
    latencyMs: number | null,
    errorMessage: string | null,
    snapshot: SslSnapshotPayload | null = null
  ): CheckResultPayload {
    return {
      monitorId: job.monitorId,
      checkedAt: new Date().toISOString(),
      region: job.region,
      status,
      statusCode: null,
      latencyMs: latencyMs ?? Date.now() - startedAt,
      responseSizeBytes: null,
      errorMessage,
      sslExpiresAt: snapshot?.expiresAt ?? null,
      sslSnapshot: snapshot,
    };
  }
}
