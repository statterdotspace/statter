export type WorkspacePlan = 'free' | 'community' | 'premium' | 'business' | 'enterprise';

/** Ascending plan order — index into this to compare two plans. */
export const WORKSPACE_PLAN_ORDER: WorkspacePlan[] = ['free', 'premium', 'business', 'enterprise'];

/**
 * Workspace-wide alerting policy. `requiredRegionConfirmations` is null while
 * the workspace leaves it to the default: one region → one confirmation, two or
 * more regions → two.
 */
export interface WorkspaceAlertingSettings {
  requiredRegionConfirmations: number | null;
}

/** Effective workspace limits. Sent by self-hosted instances only; the cloud derives them from the plan. */
export interface WorkspaceLimits {
  maxMembers: number;
  maxMonitors: number;
  minIntervalSeconds: number;
  historyDays: number;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  // Effective plan, resolved server-side from the workspace's subscription.
  plan: WorkspacePlan;
  limits?: WorkspaceLimits;
  inviteCode: string;
  membersCount?: number;
  alertingSettings: WorkspaceAlertingSettings | null;
  createdAt: string;
  updatedAt: string;
}

export type WorkspaceMembershipRole = 'owner' | 'admin' | 'member';
export type WorkspaceMemberStatus = 'active' | 'invited';
export type WorkspaceInvitableRole = 'admin' | 'member';

export interface WorkspaceMemberRow {
  id: string;
  /** The account behind the row. Null for pending invitations. */
  userId: string | null;
  email: string;
  role: WorkspaceMembershipRole;
  status: WorkspaceMemberStatus;
}

export interface WorkspaceMembersListQuery {
  page?: number;
  perPage?: number;
}

export interface WorkspaceMembersListMeta {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  currentUserRole: WorkspaceMembershipRole | null;
}

export interface WorkspaceMembersListResponse {
  data: WorkspaceMemberRow[];
  meta: WorkspaceMembersListMeta;
}

export interface WorkspaceInvitationItemPayload {
  email: string;
  role: WorkspaceInvitableRole;
}

export interface WorkspaceInviteMembersPayload {
  invitations: WorkspaceInvitationItemPayload[];
}

export interface WorkspaceInviteMembersResponse {
  data: WorkspaceMemberRow[];
  meta: {
    requested: number;
    invited: number;
    skipped: number;
  };
}

export interface AcceptInvitationResponse {
  workspaceId: string;
  workspaceSlug: string;
  workspaceName: string;
}

export interface CreateWorkspacePayload {
  name: string;
  slug?: string;
  logoUrl?: string;
}

export interface UpdateWorkspacePayload {
  name?: string;
  slug?: string;
  logoUrl?: string;
  alertingSettings?: WorkspaceAlertingSettings;
}
