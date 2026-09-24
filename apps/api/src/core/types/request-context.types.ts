import { Request } from 'express';
import { EventEntity as PaddleEventEntity } from '@paddle/paddle-node-sdk';
import {
  IncidentOrm,
  InvitationOrm,
  MaintenanceWindowOrm,
  MonitorOrm,
  ProjectOrm,
  ProjectMemberOrm,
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
  project?: ProjectOrm;
  projectMember?: ProjectMemberOrm;
  accessibleMonitorIds?: string[] | null;
  monitor?: MonitorOrm;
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
  paddleEvent?: PaddleEventEntity;
}
