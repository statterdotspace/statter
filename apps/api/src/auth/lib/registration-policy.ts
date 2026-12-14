export interface RegistrationPolicyInput {
  isCloud: boolean;
  openByConfig: boolean;
  /** All users, confirmed or not: the first sign-up is verified at once, so none can squat. */
  userCount: number;
  /** A pending invitation exists for the email that is signing up. */
  hasPendingInvite?: boolean;
}

export const isRegistrationOpen = (input: RegistrationPolicyInput): boolean =>
  input.isCloud || input.openByConfig || input.userCount === 0 || !!input.hasPendingInvite;
