export const licenseKeys = {
  all: ['license'] as const,
  status: () => [...licenseKeys.all, 'status'] as const,
};
