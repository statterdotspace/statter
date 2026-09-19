import type { EscalationTargetVariant } from '../model/types';

export const escalationTargetVariantOptions: EscalationTargetVariant[] = [
  'notification',
  'on_call',
  'all_members',
];

export const escalationTargetVariantLabel: Record<EscalationTargetVariant, string> = {
  notification: 'Notification channel',
  on_call: 'Whoever is on call',
  all_members: 'Everyone in the workspace',
};
