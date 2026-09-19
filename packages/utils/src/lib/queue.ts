export const CHECKS_EXCHANGE_DEFAULT = 'checks';

/**
 * Latency budget carried on the job so the worker can mark a check `degraded`
 * against the same threshold the API opens latency incidents on.
 */
export interface LatencyBudget {
  /** Percentile the budget is enforced on when the API aggregates checks. */
  percentile: 50 | 75 | 90 | 95 | 99;
  /** Ceiling in milliseconds — above this the budget is considered broken. */
  thresholdMs: number;
  /** How many consecutive breaching checks open an incident. */
  forConsecutiveChecks: number;
}

export interface CheckJobPayload {
  jobId: string;
  monitorId: string;
  workspaceId: string;
  projectId: string | null;
  url?: string | null;
  type: string;
  region: string;
  timeoutMs: number;
  expectedStatus?: number | null;
  degradedThresholdMs: number | null;
  latencyBudget?: LatencyBudget | null;
  config?: Record<string, unknown> | null;
  queuedAt: string;
}

/**
 * A request split into the phases that actually consume the time. One total
 * says something is slow; these say which layer to go and fix.
 */
export interface CheckTimingPhases {
  /** Hostname resolution. */
  dnsMs: number | null;
  /** TCP handshake (SYN → connected). */
  tcpMs: number | null;
  /** TLS handshake on top of the established socket. */
  tlsMs: number | null;
  /** Time to first byte, measured from the end of the handshake. */
  ttfbMs: number | null;
  /** Body download, first byte → last byte. */
  transferMs: number | null;
}

/** One link of the certificate chain, leaf first. */
export interface SslChainLink {
  subject: string | null;
  issuer: string | null;
  validFrom: string | null;
  validTo: string | null;
  signatureAlgorithm: string | null;
  keyBits: number | null;
  fingerprint256: string | null;
  /** True for the self-issued link that terminates the chain. */
  isRoot: boolean;
}

/**
 * Everything the SSL checker learned about a host in one pass — expiry, the
 * whole chain, and the configuration an auditor would grade.
 */
export interface SslSnapshotPayload {
  host: string;
  port: number;
  expiresAt: string | null;
  daysRemaining: number | null;
  subject: string | null;
  issuer: string | null;
  fingerprint256: string | null;
  /** SAN entries — a certificate covering nine subdomains reports nine. */
  sans: string[];
  chain: SslChainLink[];
  protocol: string | null;
  cipherName: string | null;
  cipherBits: number | null;
  forwardSecrecy: boolean;
  hsts: boolean;
  hstsMaxAgeSeconds: number | null;
  ocspStapled: boolean;
  selfSigned: boolean;
  hostnameMatch: boolean;
  /** A+ … F, scored on the same shape as the well-known public SSL tools. */
  grade: string;
  gradeScore: number;
  gradeNotes: string[];
  /** The warning threshold (in days) this check fell under, if any. */
  thresholdCrossedDays: number | null;
}

export interface CheckResultPayload extends Partial<CheckTimingPhases> {
  monitorId: string;
  checkedAt: string;
  region: string;
  status: 'up' | 'down' | 'degraded' | 'timeout';
  statusCode: number | null;
  latencyMs: number | null;
  responseSizeBytes: number | null;
  errorMessage: string | null;
  /** SSL/TLS certificate expiry (ISO string), reported by the ssl checker. */
  sslExpiresAt?: string | null;
  /** Full TLS inspection, reported by the ssl checker only. */
  sslSnapshot?: SslSnapshotPayload | null;
}

export const getChecksQueueName = (region: string): string => `checks_${region}`;

export const CHECK_RESULTS_EXCHANGE_DEFAULT = 'check_results';
export const getCheckResultsQueueName = (region: string): string => `check_results_${region}`;

export const getChecksDlxName = (): string => 'checks.dlx';
export const getChecksDlqName = (region: string): string => `checks_${region}.dlq`;

export const getCheckResultsDlxName = (): string => 'check_results.dlx';
export const getCheckResultsDlqName = (region: string): string => `check_results_${region}.dlq`;
