export type OnCallRotationVariant = 'daily' | 'weekly' | 'follow_the_sun';

/** A person in the rotation, in the order they take the pager. */
export interface OnCallParticipant {
  userId: string;
  /** Personal channel; falls back to their account email when omitted. */
  notificationId?: string;
}

/** A one-off swap — holidays, illness, "I'll take Tuesday". */
export interface OnCallOverride {
  userId: string;
  from: string;
  to: string;
}

export interface OnCallSchedule {
  id: string;
  workspaceId: string;
  name: string;
  variant: OnCallRotationVariant;
  timezone: string;
  /** Local time-of-day the pager changes hands, `HH:mm`. */
  handoffTime: string;
  /** Anchor instant the rotation counts shifts from. */
  startsAt: string;
  participants: OnCallParticipant[];
  overrides: OnCallOverride[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOnCallSchedulePayload {
  name: string;
  variant: OnCallRotationVariant;
  timezone?: string;
  handoffTime?: string;
  startsAt: string;
  participants: OnCallParticipant[];
  overrides?: OnCallOverride[];
  enabled?: boolean;
}

export type UpdateOnCallSchedulePayload = Partial<CreateOnCallSchedulePayload>;

/** Who has the pager right now, as answered by the API. */
export interface CurrentOnCall {
  at: string;
  participant: OnCallParticipant | null;
}
