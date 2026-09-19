/**
 * Scores a TLS configuration the way an auditor would: protocol versions,
 * cipher strength, forward secrecy, HSTS and OCSP stapling. Expiry is the
 * obvious failure — a weak cipher suite is the one that shows up in a review.
 *
 * The scale follows the shape of the well-known public SSL tools: start at
 * 100, subtract for each weakness, and cap the grade when something is
 * disqualifying (an expired or hostname-mismatched certificate can never
 * grade above F, a TLS 1.0 endpoint can never reach an A).
 */

export interface TlsGradeInput {
  protocol: string | null;
  cipherName: string | null;
  cipherBits: number | null;
  forwardSecrecy: boolean;
  hsts: boolean;
  hstsMaxAgeSeconds: number | null;
  ocspStapled: boolean;
  selfSigned: boolean;
  hostnameMatch: boolean;
  expired: boolean;
  /** Smallest RSA/EC key size seen anywhere in the chain. */
  weakestKeyBits: number | null;
  /** Signature algorithms used across the chain, lowercased. */
  signatureAlgorithms: string[];
}

export interface TlsGradeResult {
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  score: number;
  notes: string[];
}

/** Six months — the point at which an HSTS policy is considered meaningful. */
const HSTS_STRONG_MAX_AGE = 15552000;

export const gradeTlsConfiguration = (input: TlsGradeInput): TlsGradeResult => {
  const notes: string[] = [];
  let score = 100;
  let ceiling: TlsGradeResult['grade'] | null = null;

  // ─── Disqualifiers ────────────────────────────────────────────────────────

  if (input.expired) {
    notes.push('Certificate has expired');
    ceiling = 'F';
    score -= 60;
  }

  if (!input.hostnameMatch) {
    notes.push('Certificate does not cover the requested hostname');
    ceiling = 'F';
    score -= 40;
  }

  if (input.selfSigned) {
    notes.push('Certificate is self-signed and not publicly trusted');
    ceiling = lowerOf(ceiling, 'C');
    score -= 20;
  }

  // ─── Protocol ─────────────────────────────────────────────────────────────

  switch (input.protocol) {
    case 'TLSv1.3':
      break;
    case 'TLSv1.2':
      score -= 5;
      break;
    case 'TLSv1.1':
      notes.push('Negotiated TLS 1.1, which is deprecated');
      ceiling = lowerOf(ceiling, 'C');
      score -= 25;
      break;
    case 'TLSv1':
      notes.push('Negotiated TLS 1.0, which is deprecated');
      ceiling = lowerOf(ceiling, 'C');
      score -= 30;
      break;
    default:
      notes.push('Could not determine the negotiated protocol version');
      score -= 10;
  }

  // ─── Cipher suite ─────────────────────────────────────────────────────────

  if (!input.forwardSecrecy) {
    notes.push('Cipher suite does not provide forward secrecy');
    ceiling = lowerOf(ceiling, 'B');
    score -= 15;
  }

  if (input.cipherBits !== null && input.cipherBits < 128) {
    notes.push(`Weak cipher strength: ${input.cipherBits}-bit`);
    ceiling = lowerOf(ceiling, 'D');
    score -= 25;
  }

  const cipher = (input.cipherName ?? '').toUpperCase();
  if (cipher.includes('RC4') || cipher.includes('3DES') || cipher.includes('NULL')) {
    notes.push(`Broken cipher in use: ${input.cipherName}`);
    ceiling = lowerOf(ceiling, 'F');
    score -= 40;
  }

  // ─── Chain hygiene ────────────────────────────────────────────────────────

  if (input.weakestKeyBits !== null && input.weakestKeyBits > 0 && input.weakestKeyBits < 2048) {
    // EC keys are compact by design — only flag genuinely small RSA moduli.
    if (input.weakestKeyBits < 256) {
      notes.push(`Weak key in the chain: ${input.weakestKeyBits}-bit`);
      ceiling = lowerOf(ceiling, 'D');
      score -= 20;
    }
  }

  if (input.signatureAlgorithms.some((algorithm) => algorithm.includes('sha1'))) {
    notes.push('SHA-1 signature present in the chain');
    ceiling = lowerOf(ceiling, 'C');
    score -= 20;
  }

  // ─── Policy headers ───────────────────────────────────────────────────────

  if (!input.hsts) {
    notes.push('HSTS is not enabled');
    score -= 5;
  } else if ((input.hstsMaxAgeSeconds ?? 0) < HSTS_STRONG_MAX_AGE) {
    notes.push('HSTS max-age is shorter than six months');
    score -= 2;
  }

  if (!input.ocspStapled) {
    notes.push('OCSP stapling is not enabled');
    score -= 3;
  }

  const bounded = Math.max(0, Math.min(100, score));
  const grade = capGrade(scoreToGrade(bounded, input), ceiling);

  if (notes.length === 0) {
    notes.push('No weaknesses found');
  }

  return { grade, score: bounded, notes };
};

const scoreToGrade = (score: number, input: TlsGradeInput): TlsGradeResult['grade'] => {
  // A+ is reserved for a configuration with nothing left to fix, which in
  // practice means modern TLS plus a real HSTS policy and stapled OCSP.
  if (
    score >= 98 &&
    input.protocol === 'TLSv1.3' &&
    input.hsts &&
    (input.hstsMaxAgeSeconds ?? 0) >= HSTS_STRONG_MAX_AGE &&
    input.ocspStapled &&
    input.forwardSecrecy
  ) {
    return 'A+';
  }

  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
};

const GRADE_ORDER: TlsGradeResult['grade'][] = ['A+', 'A', 'B', 'C', 'D', 'F'];

/** Returns whichever of the two grades is worse (F beats A+). */
const lowerOf = (
  current: TlsGradeResult['grade'] | null,
  candidate: TlsGradeResult['grade']
): TlsGradeResult['grade'] => {
  if (!current) return candidate;
  return GRADE_ORDER.indexOf(candidate) > GRADE_ORDER.indexOf(current) ? candidate : current;
};

const capGrade = (
  grade: TlsGradeResult['grade'],
  ceiling: TlsGradeResult['grade'] | null
): TlsGradeResult['grade'] => (ceiling ? lowerOf(grade, ceiling) : grade);

/**
 * A cipher provides forward secrecy when the key exchange is ephemeral.
 * TLS 1.3 only defines forward-secret suites, so it always qualifies.
 */
export const hasForwardSecrecy = (protocol: string | null, cipherName: string | null): boolean => {
  if (protocol === 'TLSv1.3') return true;
  const name = (cipherName ?? '').toUpperCase();
  return name.includes('ECDHE') || name.includes('DHE');
};

/** Reads `max-age` out of a Strict-Transport-Security header value. */
export const parseHstsMaxAge = (header: string | undefined): number | null => {
  if (!header) return null;
  const match = /max-age\s*=\s*"?(\d+)"?/i.exec(header);
  return match ? Number(match[1]) : null;
};
