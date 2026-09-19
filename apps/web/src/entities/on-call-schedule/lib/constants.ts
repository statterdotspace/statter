import type { OnCallRotationVariant } from '../model/types';

export const onCallRotationVariantOptions: OnCallRotationVariant[] = [
  'daily',
  'weekly',
  'follow_the_sun',
];

export const onCallRotationVariantLabel: Record<OnCallRotationVariant, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  follow_the_sun: 'Follow the sun',
};

export const onCallRotationVariantHint: Record<OnCallRotationVariant, string> = {
  daily: 'The pager changes hands every day at the handoff time.',
  weekly: 'One person holds the pager for a week at a time.',
  follow_the_sun: 'The day is split evenly between participants, so nobody is woken up.',
};
