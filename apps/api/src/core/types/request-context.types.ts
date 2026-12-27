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
  IntegrationConnectionOrm,
  IntegrationDeliveryOrm,
  IntegrationTargetOrm,
  IncidentExternalIssueOrm,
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
  apiKey?: ApiKeyOrm;
  integrationConnection?: IntegrationConnectionOrm;
  integrationTarget?: IntegrationTargetOrm;
  integrationDelivery?: IntegrationDeliveryOrm;
  integrationState?: { purpose: 'manifest' | 'install' | 'oauth' | 'reauth'; data: string };
  incidentExternalIssue?: IncidentExternalIssueOrm;
  paddleEvent?: PaddleEventEntity;
}
