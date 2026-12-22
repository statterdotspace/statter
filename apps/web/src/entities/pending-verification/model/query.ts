export const pendingVerificationKeys = {
  all: ['pending-verifications'] as const,
  list: () => [...pendingVerificationKeys.all, 'list'] as const,
};
