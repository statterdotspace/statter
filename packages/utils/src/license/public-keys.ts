/**
 * Trusted Ed25519 license signing keys: kid -> base64 public key (SPKI DER or raw 32 bytes).
 * Filled in after `license:keygen` on the license server. Intentionally not overridable via env.
 */
export const LICENSE_PUBLIC_KEYS: Record<string, string> = {};
