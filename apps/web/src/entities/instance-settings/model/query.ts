export const instanceSettingsKeys = {
  all: ['instance-settings'] as const,
  detail: () => [...instanceSettingsKeys.all, 'detail'] as const,
};
