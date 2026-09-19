import { gradeTlsConfiguration, hasForwardSecrecy, parseHstsMaxAge, TlsGradeInput } from './tls-grade';

/** A modern, fully-configured endpoint — the A+ baseline. */
const perfect = (overrides: Partial<TlsGradeInput> = {}): TlsGradeInput => ({
  protocol: 'TLSv1.3',
  cipherName: 'TLS_AES_256_GCM_SHA384',
  cipherBits: 256,
  forwardSecrecy: true,
  hsts: true,
  hstsMaxAgeSeconds: 31536000,
  ocspStapled: true,
  selfSigned: false,
  hostnameMatch: true,
  expired: false,
  weakestKeyBits: 2048,
  signatureAlgorithms: ['sha256withrsaencryption'],
  ...overrides,
});

describe('gradeTlsConfiguration', () => {
  it('awards A+ only to a configuration with nothing left to fix', () => {
    const result = gradeTlsConfiguration(perfect());
    expect(result.grade).toBe('A+');
    expect(result.notes).toEqual(['No weaknesses found']);
  });

  it('drops below A+ without OCSP stapling, but stays strong', () => {
    const result = gradeTlsConfiguration(perfect({ ocspStapled: false }));
    expect(result.grade).toBe('A');
    expect(result.notes).toContain('OCSP stapling is not enabled');
  });

  it('caps an expired certificate at F however good the rest is', () => {
    const result = gradeTlsConfiguration(perfect({ expired: true }));
    expect(result.grade).toBe('F');
    expect(result.notes).toContain('Certificate has expired');
  });

  it('caps a hostname mismatch at F', () => {
    expect(gradeTlsConfiguration(perfect({ hostnameMatch: false })).grade).toBe('F');
  });

  it('caps a deprecated protocol at C', () => {
    const result = gradeTlsConfiguration(perfect({ protocol: 'TLSv1' }));
    expect(result.grade).toBe('C');
    expect(result.notes).toContain('Negotiated TLS 1.0, which is deprecated');
  });

  it('caps a suite without forward secrecy at B', () => {
    const result = gradeTlsConfiguration(
      perfect({ protocol: 'TLSv1.2', cipherName: 'AES256-SHA', forwardSecrecy: false })
    );
    expect(result.grade).toBe('B');
    expect(result.notes).toContain('Cipher suite does not provide forward secrecy');
  });

  it('caps a broken cipher at F', () => {
    expect(
      gradeTlsConfiguration(perfect({ protocol: 'TLSv1.2', cipherName: 'RC4-MD5' })).grade
    ).toBe('F');
  });

  it('caps a self-signed certificate at C', () => {
    expect(gradeTlsConfiguration(perfect({ selfSigned: true })).grade).toBe('C');
  });

  it('flags SHA-1 anywhere in the chain', () => {
    const result = gradeTlsConfiguration(
      perfect({ signatureAlgorithms: ['sha256withrsaencryption', 'sha1withrsaencryption'] })
    );
    expect(result.notes).toContain('SHA-1 signature present in the chain');
    expect(result.grade).toBe('C');
  });

  it('keeps the score inside 0–100', () => {
    const result = gradeTlsConfiguration(
      perfect({ expired: true, hostnameMatch: false, cipherName: 'RC4-MD5', protocol: 'TLSv1' })
    );
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('notes a short HSTS policy without punishing it like a missing one', () => {
    const short = gradeTlsConfiguration(perfect({ hstsMaxAgeSeconds: 3600 }));
    const missing = gradeTlsConfiguration(perfect({ hsts: false, hstsMaxAgeSeconds: null }));

    expect(short.notes).toContain('HSTS max-age is shorter than six months');
    expect(short.score).toBeGreaterThan(missing.score);
  });
});

describe('hasForwardSecrecy', () => {
  it('always holds for TLS 1.3', () => {
    expect(hasForwardSecrecy('TLSv1.3', 'TLS_AES_128_GCM_SHA256')).toBe(true);
  });

  it('recognises ephemeral key exchange on older protocols', () => {
    expect(hasForwardSecrecy('TLSv1.2', 'ECDHE-RSA-AES128-GCM-SHA256')).toBe(true);
    expect(hasForwardSecrecy('TLSv1.2', 'DHE-RSA-AES256-SHA')).toBe(true);
    expect(hasForwardSecrecy('TLSv1.2', 'AES256-SHA')).toBe(false);
  });
});

describe('parseHstsMaxAge', () => {
  it('reads max-age out of the header', () => {
    expect(parseHstsMaxAge('max-age=31536000; includeSubDomains')).toBe(31536000);
    expect(parseHstsMaxAge('max-age="600"')).toBe(600);
  });

  it('returns null when there is nothing to read', () => {
    expect(parseHstsMaxAge(undefined)).toBeNull();
    expect(parseHstsMaxAge('includeSubDomains')).toBeNull();
  });
});
