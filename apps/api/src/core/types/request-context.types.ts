import { Request } from 'express';
import { EventEntity as PaddleEventEntity } from '@paddle/paddle-node-sdk';
import {
  ApiKeyOrm,
  IncidentOrm,
  InvitationOrm,
  MaintenanceWindowOrm,
  MonitorOrm,
  TagOrm,
  SubscriptionOrm,
  UserOrm,
  NotificationOrm,
  WorkspaceMemberOrm,
  WorkspaceOrm,
  StatusPageOrm,
  StatusPageGroupOrm,
  StatusPageComponentOrm,
  StatusPageIncidentOrm,
  SslSnapshotOrm,
  NotificationRuleOrm,
  EscalationPolicyOrm,
  OnCallScheduleOrm,
} from '@statter/database';

export interface RequestContext extends Request {
  user?: UserOrm;
  workspaceId?: string;
  workspace?: WorkspaceOrm;
  workspaceMember?: WorkspaceMemberOrm;
  currentInvitation?: InvitationOrm;
  currentMember?: WorkspaceMemberOrm;
  monitor?: MonitorOrm;
  tag?: TagOrm;
  maintenanceWindow?: MaintenanceWindowOrm;
  subscription?: SubscriptionOrm;
  incident?: IncidentOrm;
  notification?: NotificationOrm;
  statusPage?: StatusPageOrm;
  statusPageGroup?: StatusPageGroupOrm;
  statusPageComponent?: StatusPageComponentOrm;
  statusPageComponents?: StatusPageComponentOrm[];
  statusPageIncident?: StatusPageIncidentOrm;
  sslSnapshot?: SslSnapshotOrm;
  notificationRule?: NotificationRuleOrm;
  escalationPolicy?: EscalationPolicyOrm;
  onCallSchedule?: OnCallScheduleOrm;
  /**
   * Either the key being managed (dashboard routes) or the key the request
   * authenticated with (`@ApiKeyAuth()` routes).
   */
  apiKey?: ApiKeyOrm;
  paddleEvent?: PaddleEventEntity;
}
