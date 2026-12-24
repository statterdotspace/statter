const CODE_PATTERN = /^[A-Za-z0-9_.-]{2,40}$/;

/**
 * Library errors (nodemailer, pg, fetch) can carry hostnames, user names or command lines in
 * their message, so only a short machine code is ever shown to the operator.
 */
export const safeErrorCode = (error: unknown, fallback = 'unknown'): string => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && CODE_PATTERN.test(code) ? code : fallback;
};
