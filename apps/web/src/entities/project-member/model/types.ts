export type ProjectMemberRole = 'viewer' | 'editor';

export interface ProjectMemberUser {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string | null;
  avatarUrl: string | null;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectMemberRole;
  /** Monitors the member is scoped to. Empty array = access to all monitors. */
  monitorIds: string[];
  user?: ProjectMemberUser;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectMemberPayload {
  userId: string;
  role?: ProjectMemberRole;
  monitorIds?: string[];
}

export interface UpdateProjectMemberPayload {
  role?: ProjectMemberRole;
  monitorIds?: string[];
}
