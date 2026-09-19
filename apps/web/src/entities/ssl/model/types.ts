export type SslGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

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

export interface SslSnapshotMonitor {
  id: string;
  name: string;
  projectId: string;
}

/**
 * The latest full TLS inspection of a monitored host — expiry, the whole
 * chain, and the configuration an auditor would grade.
 */
export interface SslSnapshot {
  id: string;
  monitorId: string;
  host: string;
  port: number;
  expiresAt: string | null;
  daysRemaining: number | null;
  subject: string | null;
  issuer: string | null;
  fingerprint256: string | null;
  /** SAN entries: a certificate covering nine subdomains reports nine. */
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
  grade: SslGrade | null;
  gradeScore: number | null;
  gradeNotes: string[];
  checkedAt: string;
  monitor?: SslSnapshotMonitor;
}
