import { Request } from 'express';
import { EventEntity as PaddleEventEntity } from '@paddle/paddle-node-sdk';
import {
  IncidentOrm,
  InvitationOrm,
  MaintenanceWindowOrm,
  MonitorOrm,
  ProjectOrm,
  SubscriptionOrm,
  UserOrm,
  NotificationOrm,
  WorkspaceMemberOrm,
  WorkspaceOrm,
} from '@statter/database';

export interface RequestContext extends Request {
  user?: UserOrm;
  workspaceId?: string;
  workspace?: WorkspaceOrm;
  workspaceMember?: WorkspaceMemberOrm;
  currentInvitation?: InvitationOrm;
  currentMember?: WorkspaceMemberOrm;
  project?: ProjectOrm;
  monitor?: MonitorOrm;
  maintenanceWindow?: MaintenanceWindowOrm;
  subscription?: SubscriptionOrm;
  incident?: IncidentOrm;
  notification?: NotificationOrm;
  paddleEvent?: PaddleEventEntity;
}
