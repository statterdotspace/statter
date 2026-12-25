export type AlertingSection = 'overview' | 'rules' | 'policies' | 'rotations' | 'confirmation';

export const ALERTING_SECTIONS: { value: AlertingSection; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'rules', label: 'Notification rules' },
  { value: 'policies', label: 'Escalation' },
  { value: 'rotations', label: 'On-call' },
  { value: 'confirmation', label: 'Confirmation' },
];

export const isAlertingSection = (value: unknown): value is AlertingSection =>
  typeof value === 'string' && ALERTING_SECTIONS.some((section) => section.value === value);
