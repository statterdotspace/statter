export const ROUTES = {
  SIGN_IN: '/sign-in',
  SIGN_UP: '/sign-up',
  CREATE_WORKSPACE: '/create-workspace',
} as const;

/**
 * Handbook entries worth linking from a page description — the few terms the
 * UI cannot explain on its own. The docs site is not live yet, so every entry
 * points at `#` until it ships.
 */
export const DOCS = {
  /** Escalation ladders and on-call rotations. */
  ALERTING: '#',
  /** SLO and error-budget burn. */
  ANALYTICS: '#',
  /** Pointing your own domain at a status page. */
  STATUS_PAGES: '#',
  /** Payload and signature of inbound and outbound webhooks. */
  WEBHOOKS: '#',
} as const;
